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
function imageUrl(value: unknown): string | undefined {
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
  const res = await fetcher(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok || !/^image\//.test(res.headers.get("content-type") ?? ""))
    throw new Error("image unavailable");
  const max = 8 * 1024 * 1024;
  if (Number(res.headers.get("content-length")) > max)
    throw new Error("image too large");
  const reader = res.body?.getReader();
  if (!reader) throw new Error("empty image");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Error("image too large");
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
  deadline = Date.now() + 450000,
}: {
  env: RuntimeEnv;
  noteId: string;
  note: Record<string, unknown>;
  fetcher?: typeof fetch;
  parse?: (bytes: Uint8Array, index: number) => Promise<string>;
  fence: () => Promise<unknown>;
  deadline?: number;
}): Promise<PostImageText[]> {
  const entries = Array.isArray(note.images_list)
    ? note.images_list
    : Array.isArray(note.image_list)
      ? note.image_list
      : [];
  if (!/^[a-f0-9]{24}$/i.test(noteId)) throw new Error("Invalid post ID");
  const output: PostImageText[] = new Array(entries.length);
  let next = 0;
  const worker = async () => {
    while (next < entries.length) {
      const i = next++,
        index = i + 1;
      const key = `post-ocr/${noteId}/${index}`;
      const cached = await env.BUCKET?.get(key + ".image.json");
      if (cached) {
        output[i] = JSON.parse(
          new TextDecoder().decode(await cached.arrayBuffer()),
        );
        continue;
      }
      const entry = entries[i] as Record<string, unknown>;
      const url =
        imageUrl(entry?.original) ??
        imageUrl(entry?.url_size_large) ??
        imageUrl(entry?.url);
      if (
        !url ||
        !env.BUCKET ||
        (!parse && !baiduConfigured(env)) ||
        Date.now() >= deadline
      ) {
        output[i] = { index, status: "unavailable" };
        continue;
      }
      await fence();
      let result: PostImageText;
      try {
        const bytes = await imageBytes(url, fetcher);
        let text: string;
        if (parse) text = await parse(bytes, index);
        else {
          const saved = await env.BUCKET.get(key + ".state.json");
          let state: BaiduParseState | undefined = saved
            ? JSON.parse(new TextDecoder().decode(await saved.arrayBuffer()))
            : undefined;
          let complete = false;
          text = "";
          for (let poll = 0; poll < 9 && Date.now() < deadline; poll++) {
            if (state?.nextPollAt && state.nextPollAt > Date.now())
              await new Promise((r) =>
                setTimeout(r, Math.min(7000, state!.nextPollAt! - Date.now())),
              );
            try {
              const parsed = await parseWithBaidu({
                env,
                bytes,
                name: `post-${index}.png`,
                sourceKey: key,
                state,
                saveState: async (s) => {
                  await fence();
                  state = s;
                  await env.BUCKET!.put(key + ".state.json", JSON.stringify(s));
                },
                fence,
              });
              text = parsed.text;
              complete = true;
              break;
            } catch (error) {
              if (
                !(error instanceof ApiError) ||
                error.code !== "DOCUMENT_PARSE_WAITING"
              )
                throw error;
            }
          }
          if (!complete) throw new Error("OCR not complete");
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
        result = { index, status: "failed" };
      }
      await fence();
      await env.BUCKET.put(key + ".image.json", JSON.stringify(result));
      output[i] = result;
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(3, entries.length) }, worker),
  );
  return output;
}
