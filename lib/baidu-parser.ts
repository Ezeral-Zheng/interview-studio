import { ApiError } from "./core";
import { deleteGenerationArtifacts } from "./generation-artifacts";
import type { RuntimeEnv } from "./store";
import type { Material } from "./types";

const API = "https://aip.baidubce.com";
const TASK = "/rest/2.0/brain/online/v2/paddle-vl-parser/task";
const POLL_MS = 7000;
const MAX_RESULT_BYTES = 8 * 1024 * 1024;
export type BaiduParseState = {
  provider: "baidu-paddle-vl";
  status: "submitting" | "rejected" | "pending" | "complete" | "failed";
  taskId?: string;
  submittedAt: number;
  nextPollAt?: number;
};
export type StoredMaterial = Material & { documentParse?: BaiduParseState };
export function baiduConfigured(env: RuntimeEnv) {
  return Boolean(env.BAIDU_OCR_API_KEY && env.BAIDU_OCR_SECRET_KEY);
}
export function usesBaidu(name: string, env: RuntimeEnv) {
  return baiduConfigured(env) && /\.(pdf|docx|png|jpe?g|webp)$/i.test(name);
}
export const parseResultKey = (sourceKey: string) => sourceKey + ".parsed.json";
export async function deleteMaterialObjects(env: RuntimeEnv, key: string) {
  await env.BUCKET?.delete(key);
  await env.BUCKET?.delete(parseResultKey(key));
  const orderId = /^private\/[^/]+\/([^/]+)\/[^/]+$/.exec(key)?.[1];
  if (orderId) await deleteGenerationArtifacts(env, orderId);
}
let tokenCache: { key: string; token: string; expiresAt: number } | undefined;
let tokenRequest:
  | { key: string; fetcher: typeof fetch; promise: Promise<string> }
  | undefined;
async function readJson(response: Response, maxBytes = MAX_RESULT_BYTES) {
  if (!response.ok)
    throw new ApiError(
      503,
      "BAIDU_UNAVAILABLE",
      "文档解析服务暂时不可用，请稍后重试",
    );
  if (Number(response.headers.get("content-length")) > maxBytes)
    throw new ApiError(
      422,
      "PARSE_RESULT_TOO_LARGE",
      "解析结果过大，请精简文档后重新上传",
    );
  const reader = response.body?.getReader();
  if (!reader)
    throw new ApiError(
      503,
      "BAIDU_RESPONSE_INVALID",
      "文档解析服务返回异常，请重试",
    );
  let length = 0;
  const parts: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > maxBytes) {
      await reader.cancel();
      throw new ApiError(
        422,
        "PARSE_RESULT_TOO_LARGE",
        "解析结果过大，请精简文档后重新上传",
      );
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<
      string,
      unknown
    >;
  } catch {
    throw new ApiError(
      503,
      "BAIDU_RESPONSE_INVALID",
      "文档解析服务返回异常，请重试",
    );
  }
}
async function fetchJson(
  url: string,
  init?: RequestInit,
  maxBytes?: number,
  fetcher: typeof fetch = fetch,
) {
  try {
    return await readJson(
      await fetcher(url, {
        ...init,
        redirect: "manual",
      }),
      maxBytes,
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // Never surface provider messages or fetch errors: they can contain credentials and signed URLs.
    throw new ApiError(
      503,
      "BAIDU_NETWORK",
      "文档解析服务连接失败，请稍后重试",
    );
  }
}
export async function baiduAccessToken(
  env: RuntimeEnv,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  if (!baiduConfigured(env))
    throw new ApiError(
      503,
      "BAIDU_NOT_CONFIGURED",
      "文档解析服务尚未配置，请联系运营者",
    );
  const key = env.BAIDU_OCR_API_KEY + ":" + env.BAIDU_OCR_SECRET_KEY;
  if (tokenCache?.key === key && tokenCache.expiresAt > Date.now())
    return tokenCache.token;
  // In-flight requests can only share the same cancellation scope. Completed
  // tokens remain shared; cancelling one order must not cancel another's auth.
  if (tokenRequest?.key === key && tokenRequest.fetcher === fetcher)
    return tokenRequest.promise;
  const promise = (async () => {
    const credentials = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: env.BAIDU_OCR_API_KEY!,
      client_secret: env.BAIDU_OCR_SECRET_KEY!,
    });
    const data = await fetchJson(
      API + "/oauth/2.0/token",
      { method: "POST", body: credentials },
      128 * 1024,
      fetcher,
    );
    if (
      typeof data.access_token !== "string" ||
      !data.access_token ||
      data.error
    )
      throw new ApiError(
        503,
        "BAIDU_AUTH_FAILED",
        "百度文档解析鉴权失败，请运营者检查服务端密钥",
      );
    tokenCache = {
      key,
      token: data.access_token,
      expiresAt:
        Date.now() + Math.max(0, Number(data.expires_in || 0) - 120) * 1000,
    };
    return data.access_token;
  })();
  tokenRequest = { key, fetcher, promise };
  try {
    return await promise;
  } finally {
    if (tokenRequest?.promise === promise) tokenRequest = undefined;
  }
}
function providerError(data: Record<string, unknown>) {
  const code = Number(data.error_code || 0);
  if (!code) return;
  if ([110, 111].includes(code)) {
    tokenCache = undefined;
    throw new ApiError(
      503,
      "BAIDU_TOKEN_EXPIRED",
      "文档解析鉴权已过期，请重试",
    );
  }
  if ([6, 17, 18, 19, 100, 110, 111].includes(code))
    throw new ApiError(
      503,
      "BAIDU_SERVICE_REJECTED",
      "百度文档解析权限、额度或调用频率受限，请运营者检查服务配置",
    );
  if ([216200, 216201, 216202, 216203, 216204, 216205].includes(code))
    throw new ApiError(
      422,
      "BAIDU_DOCUMENT_INVALID",
      "文档无法解析，请检查文件是否损坏或加密，或粘贴材料正文",
    );
  throw new ApiError(
    503,
    "BAIDU_SERVICE_REJECTED",
    "百度文档解析未接受请求，请运营者检查服务权限与额度",
  );
}
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function inspectBaiduResult(data: Record<string, unknown>) {
  if (!Array.isArray(data.pages) || !data.pages.length)
    throw new ApiError(
      422,
      "BAIDU_EMPTY_RESULT",
      "文档未识别出可用正文，请上传清晰文件或粘贴文本",
    );
  const pages = data.pages.map((value) => {
    const page = object(value);
    const plainText = typeof page.text === "string" ? page.text.trim() : "";
    const tables = Array.isArray(page.tables) ? page.tables.map(object) : [];
    if (!Array.isArray(page.layouts)) return plainText;
    const layoutText = page.layouts
      .map((value) => {
        const block = object(value);
        if (block.type === "table") {
          const table = tables.find((t) => t.layout_id === block.layout_id);
          return typeof table?.markdown === "string" ? table.markdown : "";
        }
        return typeof block.text === "string" ? block.text : "";
      })
      .filter(Boolean)
      .join("\n")
      .trim();
    // Some real responses concatenate all blocks in page.text. Recover boundaries only
    // when the layout content is complete; page.markdown may omit names in headers.
    const compact = (text: string) => text.replace(/\s/g, "");
    if (
      layoutText &&
      (!plainText || compact(layoutText) === compact(plainText))
    )
      return layoutText;
    return plainText || layoutText;
  });
  return {
    text: pages
      .join("\n\n")
      .replace(/\u0000/g, "")
      .trim(),
    emptyPages: pages.flatMap((text, index) => (text ? [] : [index + 1])),
    pageCount: pages.length,
  };
}
export function textFromBaiduResult(data: Record<string, unknown>) {
  const result = inspectBaiduResult(data);
  // Strict callers retain their prior contract. Preview callers must show the warnings.
  if (result.emptyPages.length)
    throw new ApiError(
      422,
      "BAIDU_INCOMPLETE_RESULT",
      "有页面未识别出文字，请检查空白页或扫描清晰度，并补充对应材料正文",
    );
  return result.text;
}
function resultUrl(value: unknown) {
  if (typeof value !== "string")
    throw new ApiError(
      503,
      "BAIDU_RESULT_MISSING",
      "文档解析结果暂不可读取，请重试",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(
      503,
      "BAIDU_RESULT_INVALID",
      "文档解析结果地址无效，请联系运营者",
    );
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    ![".bcebos.com", ".baidubce.com"].some((suffix) =>
      url.hostname.endsWith(suffix),
    )
  )
    throw new ApiError(
      503,
      "BAIDU_RESULT_INVALID",
      "文档解析结果地址无效，请联系运营者",
    );
  return url.href;
}
export async function parseWithBaidu({
  env,
  bytes,
  name,
  sourceKey,
  state,
  saveState,
  fence,
  fetcher = fetch,
}: {
  env: RuntimeEnv;
  bytes: Uint8Array;
  name: string;
  sourceKey: string;
  state?: BaiduParseState;
  saveState: (state: BaiduParseState) => Promise<void>;
  fence: () => Promise<unknown>;
  fetcher?: typeof fetch;
}): Promise<{
  text: string;
  state: BaiduParseState;
  emptyPages: number[];
  pageCount: number;
}> {
  if (!env.BUCKET)
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "私人文件存储未配置");
  if (state?.status === "complete") {
    const cached = await env.BUCKET.get(parseResultKey(sourceKey));
    if (!cached)
      throw new ApiError(
        503,
        "BAIDU_CACHE_MISSING",
        "已解析材料的缓存缺失，请联系运营者恢复",
      );
    const result = inspectBaiduResult(
      JSON.parse(new TextDecoder().decode(await cached.arrayBuffer())),
    );
    return { ...result, state };
  }
  if (state?.status === "submitting" && !state.taskId)
    throw new ApiError(
      503,
      "BAIDU_SUBMISSION_UNKNOWN",
      "上次文档提交结果尚未确认，为避免重复计费已暂停，请联系运营者核查",
    );
  if (state?.status === "failed")
    throw new ApiError(
      422,
      "BAIDU_TASK_FAILED",
      "文档解析任务失败，请补交可读文件或粘贴正文",
    );
  if (state?.taskId && state.nextPollAt && state.nextPollAt > Date.now())
    throw new ApiError(
      202,
      "DOCUMENT_PARSE_WAITING",
      "正在读取申请材料，请稍候",
    );
  const token = await baiduAccessToken(env, fetcher);
  await fence();
  if (!state?.taskId) {
    state = {
      provider: "baidu-paddle-vl",
      status: "submitting",
      submittedAt: Date.now(),
    };
    await saveState(state);
    const chunks: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 16384)
      chunks.push(
        String.fromCharCode(...bytes.subarray(offset, offset + 16384)),
      );
    const body = new URLSearchParams({
      file_name: name,
      file_data: btoa(chunks.join("")),
      return_span_boxes: "true",
      relevel_titles: "true",
    });
    const data = await fetchJson(
      API + TASK + "?access_token=" + encodeURIComponent(token),
      { method: "POST", body },
      128 * 1024,
      fetcher,
    );
    // A definite rejection is safe to retry. Network/invalid responses preserve the submission marker.
    if (data.error_code) {
      await saveState({ ...state, status: "rejected" });
      providerError(data);
    }
    const result = object(data.result);
    if (typeof result.task_id !== "string" || !result.task_id)
      throw new ApiError(
        503,
        "BAIDU_SUBMISSION_UNKNOWN",
        "文档提交结果尚未确认，为避免重复计费已暂停，请联系运营者核查",
      );
    state = {
      ...state,
      taskId: result.task_id,
      status: "pending",
      nextPollAt: Date.now() + POLL_MS,
    };
    await saveState(state);
    throw new ApiError(
      202,
      "DOCUMENT_PARSE_WAITING",
      "正在读取申请材料，请稍候",
    );
  }
  // Persist a rate-limit gate before polling, so retries share it across requests.
  state = { ...state, nextPollAt: Date.now() + POLL_MS };
  await saveState(state);
  const data = await fetchJson(
    API + TASK + "/query?access_token=" + encodeURIComponent(token),
    { method: "POST", body: new URLSearchParams({ task_id: state.taskId! }) },
    128 * 1024,
    fetcher,
  );
  providerError(data);
  const result = object(data.result);
  if (result.task_id && result.task_id !== state.taskId)
    throw new ApiError(
      503,
      "BAIDU_RESULT_INVALID",
      "文档解析结果不匹配，请联系运营者",
    );
  if (["pending", "processing", "running"].includes(String(result.status)))
    throw new ApiError(
      202,
      "DOCUMENT_PARSE_WAITING",
      "正在读取申请材料，请稍候",
    );
  if (result.status === "failed") {
    await saveState({ ...state, status: "failed" });
    throw new ApiError(
      422,
      "BAIDU_TASK_FAILED",
      "文档解析失败，请检查文件是否可读，并联系运营者确认服务额度",
    );
  }
  if (result.status !== "success")
    throw new ApiError(
      503,
      "BAIDU_RESPONSE_INVALID",
      "文档解析服务返回异常，请重试",
    );
  const parsed = await fetchJson(
    resultUrl(result.parse_result_url),
    undefined,
    undefined,
    fetcher,
  );
  const preview = inspectBaiduResult(parsed);
  await fence();
  await env.BUCKET.put(parseResultKey(sourceKey), JSON.stringify(parsed));
  state = { ...state, status: "complete", nextPollAt: undefined };
  try {
    await saveState(state);
  } catch (error) {
    await env.BUCKET.delete(parseResultKey(sourceKey));
    throw error;
  }
  return { ...preview, state };
}
