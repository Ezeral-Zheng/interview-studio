import { ApiError } from "./core";
import type { Programme, Source } from "./types";

export function normalizePostUrl(value: string): string {
  const invalid = () =>
    new ApiError(
      400,
      "INVALID_POST_LINK",
      "请逐条填写有效的小红书帖子链接（支持原帖或 xhslink 分享链接）",
    );
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw invalid();
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port
  )
    throw invalid();
  if (["xiaohongshu.com", "www.xiaohongshu.com"].includes(url.hostname)) {
    const match = url.pathname.match(
      /^\/(?:explore|discovery\/item)\/([a-f0-9]{24})\/?$/i,
    );
    if (!match) throw invalid();
    return "https://www.xiaohongshu.com/explore/" + match[1].toLowerCase();
  }
  if (
    ["xhslink.com", "www.xhslink.com"].includes(url.hostname) &&
    /^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\/?$/.test(url.pathname)
  ) {
    return "https://xhslink.com" + url.pathname.replace(/\/$/, "");
  }
  throw invalid();
}

// Keep immutable report snapshots and the ID-based generation contract intact.
// Each post has its own source record; editors work with URLs rather than IDs.
export function withQuestionPostLinks(
  p: Programme,
  questionId: string,
  values: unknown,
) {
  if (
    !Array.isArray(values) ||
    values.length > 100 ||
    values.some((v) => typeof v !== "string" || !v.trim() || v.length > 4096)
  )
    throw new ApiError(
      400,
      "INVALID_POST_LINK",
      "每条来源需单独填写帖子链接，最多100条",
    );
  const question = p.questions?.find((q) => q.id === questionId);
  if (!question)
    throw new ApiError(400, "INVALID_REFERENCE", "找不到要关联帖子的题目");
  const urls = [...new Set((values as string[]).map(normalizePostUrl))];
  const sources = [...(p.sources ?? [])];
  const ids = urls.map((url) => {
    const existing = sources.find((s) => {
      try {
        return normalizePostUrl(s.url) === url;
      } catch {
        return false;
      }
    });
    if (existing) return existing.id;
    const note = url.match(/\/explore\/([a-f0-9]{24})$/)?.[1];
    let id = "xhs-" + (note ?? crypto.randomUUID());
    if (sources.some((s) => s.id === id)) id = "xhs-" + crypto.randomUUID();
    sources.push({
      id,
      url,
      title: "小红书帖子 · " + question.zh.slice(0, 160),
      excerpt:
        "关联题目：" + question.zh.slice(0, 350) + "。原帖内容待补充核对。",
      type: "手动关联帖子（待补充摘要）",
    });
    return id;
  });
  return {
    sources,
    questions: p.questions!.map((q) =>
      q.id === questionId ? { ...q, sourceIds: ids } : q,
    ),
  };
}

export function referencedSources(
  sources: Source[],
  sourceIds: string[],
): Source[] {
  const seen = new Set<string>();
  return sourceIds.flatMap((id) => {
    const source = sources.find((s) => s.id === id);
    if (!source || seen.has(source.url)) return [];
    seen.add(source.url);
    return [source];
  });
}
