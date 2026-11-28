import { taskHeartbeat } from "./task-heartbeat";
import { ApiError } from "./core";
import {
  baiduConfigured,
  parseWithBaidu,
  type BaiduParseState,
} from "./baidu-parser";
import type { RuntimeEnv } from "./store";
import type { PostImageText } from "./types";

export function safePostText(value: string) {
  return value
    .replace(/https?:\/\/\S+/g, "[链接省略]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[邮箱省略]")
    .replace(/(?:\+?86[- ]?)?1[3-9]\d{9}/g, "[电话省略]")
    .replace(/(?:xsec_token|user_id|token)\s*[:=]\s*\S+/gi, "[凭据省略]");
}
export function imageUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return;
    if (
      !["xhscdn.com", "rednotecdn.com", "xiaohongshu.com"].some(
        (h) => url.hostname === h || url.hostname.endsWith("." + h),
      )
    )
      return;
    return url.href;
  } catch {
    return;
  }
}
async function imageBytes(url: string, fetcher: typeof fetch) {
  let res: Response;
  try {
    res = await fetcher(url, {
      redirect: "manual",
    });
  } catch (error) {
    throw new ApiError(
      503,
      error instanceof Error && error.name === "TimeoutError"
        ? "IMAGE_DOWNLOAD_TIMEOUT"
        : "IMAGE_DOWNLOAD_NETWORK",
      "原图下载连接未完成，已保留检查点",
    );
  }
  if (!res.ok)
    throw new ApiError(
      503,
      `IMAGE_HTTP_${res.status}`,
      "原图下载未成功，已记录HTTP状态",
    );
  if (!/^image\//.test(res.headers.get("content-type") ?? ""))
    throw new ApiError(
      422,
      "IMAGE_CONTENT_TYPE_INVALID",
      "原图地址返回的内容不是图片",
    );
  const max = 8 * 1024 * 1024;
  if (Number(res.headers.get("content-length")) > max)
    throw new ApiError(422, "IMAGE_TOO_LARGE", "原图超过8MB读取上限");
  const reader = res.body?.getReader();
  if (!reader) throw new ApiError(422, "IMAGE_EMPTY", "原图响应内容为空");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new ApiError(422, "IMAGE_TOO_LARGE", "原图超过8MB读取上限");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  return bytes;
}
export async function readPostImages({
  env,
  noteId,
  note,
  fetcher = fetch,
  parse,
  fence,
  retryIncomplete = false,
  forceRetry = false,
}: {
  env: RuntimeEnv;
  noteId: string;
  note: Record<string, unknown>;
  fetcher?: typeof fetch;
  parse?: (bytes: Uint8Array, index: number) => Promise<string>;
  fence: () => Promise<unknown>;
  retryIncomplete?: boolean;
  forceRetry?: boolean;
}): Promise<PostImageText[]> {
  const entries = Array.isArray(note.images_list)
    ? note.images_list
    : Array.isArray(note.image_list)
      ? note.image_list
      : [];
  if (!/^[a-f0-9]{24}$/i.test(noteId)) throw new Error("Invalid post ID");
  // Save every address before processing any image. Addresses stay private.
  if (env.BUCKET)
    await savePostImageManifest(
      env,
      noteId,
      entries.map((entry) => {
        const e = entry as Record<string, unknown>;
        return (
          imageUrl(e?.original) ??
          imageUrl(e?.url_size_large) ??
          imageUrl(e?.url)
        );
      }),
      fence,
    );
  const output: PostImageText[] = new Array(entries.length);
  let next = 0;
  const worker = async () => {
    while (next < entries.length) {
      const i = next++,
        index = i + 1;
      const key = `post-ocr/${noteId}/${index}`;
      if (!env.DB)
        throw new ApiError(
          503,
          "DATABASE_UNAVAILABLE",
          "图片任务锁尚未配置，不能安全提交识别任务",
        );
      await fence();
      const lockToken = crypto.randomUUID();
      const claim = await env.DB.prepare(
        "INSERT INTO post_image_leases(image_key,token,lease_until) VALUES(?,?,?) ON CONFLICT(image_key) DO UPDATE SET token=excluded.token,lease_until=excluded.lease_until WHERE post_image_leases.lease_until<=?",
      )
        .bind(key, lockToken, Date.now() + 90000, Date.now())
        .run();
      if (!claim.meta.changes) {
        output[i] = {
          index,
          status: "pending",
          errorCode: "IMAGE_LOCK_WAITING",
        };
        continue;
      }
      const heartbeat = taskHeartbeat(async () => {
        await fence();
        const owned = await env
          .DB!.prepare(
            "UPDATE post_image_leases SET lease_until=? WHERE image_key=? AND token=? AND lease_until>?",
          )
          .bind(Date.now() + 90000, key, lockToken, Date.now())
          .run();
        if (!owned.meta.changes)
          throw new ApiError(
            409,
            "LEASE_LOST",
            "图片处理锁已失效，停止提交和写回",
          );
      });
      const imageFence = heartbeat.check;
      try {
        const cached = await env.BUCKET?.get(key + ".image.json");
        const previous: PostImageText | undefined = cached
          ? JSON.parse(new TextDecoder().decode(await cached.arrayBuffer()))
          : undefined;
        if (
          previous &&
          (previous.status === "complete" ||
            previous.status === "empty" ||
            !retryIncomplete ||
            (!forceRetry && (previous.nextRunAt ?? 0) > Date.now()))
        ) {
          output[i] = previous;
          continue;
        }
        const entry = entries[i] as Record<string, unknown>;
        const url =
          imageUrl(entry?.original) ??
          imageUrl(entry?.url_size_large) ??
          imageUrl(entry?.url);
        if (!env.BUCKET || (!parse && !baiduConfigured(env))) {
          output[i] = {
            index,
            status: "unavailable",
            errorCode: !env.BUCKET
              ? "STORAGE_UNAVAILABLE"
              : "BAIDU_NOT_CONFIGURED",
          };
          continue;
        }
        await imageFence();
        let result: PostImageText;
        const saved = await env.BUCKET.get(key + ".state.json");
        let state: BaiduParseState | undefined = saved
          ? JSON.parse(new TextDecoder().decode(await saved.arrayBuffer()))
          : undefined;
        try {
          let bytes = new Uint8Array();
          if (!state?.taskId && state?.status !== "submitting") {
            const original = await env.BUCKET.get(key + ".original");
            if (original) bytes = new Uint8Array(await original.arrayBuffer());
            else {
              if (!url)
                throw new ApiError(
                  422,
                  "IMAGE_URL_MISSING",
                  "原图地址缺失，需要补充原图",
                );
              bytes = await imageBytes(url, heartbeat.fetcher(fetcher));
              await imageFence();
              await env.BUCKET.put(key + ".original", bytes);
            }
          }
          let text: string;
          if (parse) text = await parse(bytes, index);
          else {
            text = "";
            while (true) {
              await imageFence();
              if (state?.nextPollAt && state.nextPollAt > Date.now())
                await new Promise((r) =>
                  setTimeout(
                    r,
                    Math.min(7000, state!.nextPollAt! - Date.now()),
                  ),
                );
              try {
                const parsed = await parseWithBaidu({
                  env,
                  bytes,
                  name: `post-${index}.png`,
                  sourceKey: key,
                  state,
                  saveState: async (s) => {
                    await imageFence();
                    state = s;
                    await env.BUCKET!.put(
                      key + ".state.json",
                      JSON.stringify(s),
                    );
                  },
                  fence: imageFence,
                  fetcher: heartbeat.fetcher(),
                });
                text = parsed.text;
                break;
              } catch (error) {
                if (
                  !(error instanceof ApiError) ||
                  error.code !== "DOCUMENT_PARSE_WAITING"
                )
                  throw error;
              }
            }
          }
          text = safePostText(text).trim();
          result = {
            index,
            status: text ? "complete" : "empty",
            ...(text ? { text } : {}),
          };
        } catch (error) {
          if (
            error instanceof ApiError &&
            /LEASE|CANCEL|PROCESS/.test(error.code)
          )
            throw error;
          const waiting =
            error instanceof ApiError &&
            error.code === "DOCUMENT_PARSE_WAITING";
          const missingAddress =
            error instanceof ApiError && error.code === "IMAGE_URL_MISSING";
          const attempts = (previous?.attempts ?? 0) + (waiting ? 0 : 1);
          result = {
            index,
            status: waiting
              ? "pending"
              : missingAddress
                ? "unavailable"
                : "failed",
            errorCode:
              error instanceof ApiError ? error.code : "IMAGE_READ_FAILED",
            attempts,
            nextRunAt: waiting
              ? (state?.nextPollAt ?? Date.now() + 7000)
              : Date.now() + Math.min(120000, 10000 * 2 ** attempts),
          };
        }
        await imageFence();
        await env.BUCKET.put(key + ".image.json", JSON.stringify(result));
        output[i] = result;
      } finally {
        await heartbeat.stop();
        await env.DB.prepare(
          "DELETE FROM post_image_leases WHERE image_key=? AND token=?",
        )
          .bind(key, lockToken)
          .run();
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(3, entries.length) }, worker),
  );
  return output;
}

export async function savePostImageManifest(
  env: RuntimeEnv,
  noteId: string,
  urls: (string | undefined)[],
  fence: () => Promise<unknown>,
) {
  if (
    !/^[a-f0-9]{24}$/i.test(noteId) ||
    urls.length > 100 ||
    urls.some((url) => url !== undefined && !imageUrl(url))
  )
    throw new ApiError(400, "INVALID_IMAGE_MANIFEST", "图片地址或帖子归属无效");
  if (!env.BUCKET)
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "图片存储未配置");
  const existing = await env.BUCKET.get(`post-ocr/${noteId}/manifest.json`);
  if (existing) {
    const data = JSON.parse(
      new TextDecoder().decode(await existing.arrayBuffer()),
    ) as { noteId: string; urls: (string | undefined)[] };
    if (
      data.noteId !== noteId ||
      !Array.isArray(data.urls) ||
      data.urls.length !== urls.length
    )
      throw new ApiError(
        422,
        "KNOWLEDGE_IMAGE_SOURCE_CHANGED",
        "原帖图片数量与检查点不符，需要核对原图",
      );
    urls = urls.map((url, i) => url ?? imageUrl(data.urls[i]));
  }
  await fence();
  await env.BUCKET.put(
    `post-ocr/${noteId}/manifest.json`,
    JSON.stringify({ noteId, urls, savedAt: new Date().toISOString() }),
  );
}

export async function resumePostImages(
  options: Omit<
    Parameters<typeof readPostImages>[0],
    "note" | "retryIncomplete"
  > & { expectedCount?: number },
) {
  const manifest = await options.env.BUCKET?.get(
    `post-ocr/${options.noteId}/manifest.json`,
  );
  if (!manifest) {
    if (
      !Number.isInteger(options.expectedCount) ||
      !options.expectedCount ||
      options.expectedCount < 1 ||
      options.expectedCount > 100
    )
      throw new ApiError(
        422,
        "KNOWLEDGE_IMAGE_SOURCE_MISSING",
        "旧版缓存未保存原图地址，需要补充原图或可访问的分享链接；不会重新收费采集帖子",
      );
    for (let i = 1; i <= options.expectedCount; i++) {
      const root = `post-ocr/${options.noteId}/${i}`;
      const cached = await options.env.BUCKET?.get(root + ".image.json");
      if (cached) {
        const image = JSON.parse(
          new TextDecoder().decode(await cached.arrayBuffer()),
        ) as PostImageText;
        if (image.status === "complete" || image.status === "empty") continue;
      }
      const state = await options.env.BUCKET?.get(root + ".state.json");
      const task = state
        ? (JSON.parse(
            new TextDecoder().decode(await state.arrayBuffer()),
          ) as BaiduParseState)
        : undefined;
      if (
        task?.taskId ||
        task?.status === "submitting" ||
        (await options.env.BUCKET?.get(root + ".original"))
      )
        continue;
      throw new ApiError(
        422,
        "KNOWLEDGE_IMAGE_SOURCE_MISSING",
        "旧版缓存没有原图地址、原图或可续查识别任务，需要补充原图或完整分享链接；不会重新收费采集",
      );
    }
    return readPostImages({
      ...options,
      retryIncomplete: true,
      note: {
        images_list: Array.from({ length: options.expectedCount }, () => ({})),
      },
    });
  }
  const data = JSON.parse(
    new TextDecoder().decode(await manifest.arrayBuffer()),
  ) as { noteId: string; urls: (string | undefined)[] };
  if (data.noteId !== options.noteId || !Array.isArray(data.urls))
    throw new ApiError(422, "INVALID_IMAGE_MANIFEST", "图片检查点归属无效");
  return readPostImages({
    ...options,
    retryIncomplete: true,
    note: { images_list: data.urls.map((url) => ({ url })) },
  });
}
