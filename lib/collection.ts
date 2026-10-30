import { ApiError } from "./core";
import { now, uid } from "./store";
import type { Store } from "./store";
import type { Programme, Source, KnowledgeQuestion } from "./types";
type Node = Record<string, unknown>;
function notes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(notes);
  if (value && typeof value === "object") {
    const v = value as Node;
    if (
      typeof v.id === "string" &&
      /^[a-f0-9]{24}$/.test(v.id) &&
      (typeof v.title === "string" || typeof v.desc === "string")
    )
      return [v];
    return Object.entries(v)
      .filter(([k]) => !["user", "author", "params", "share_info"].includes(k))
      .flatMap(([, v]) => notes(v));
  }
  return [];
}
function safeExcerpt(value: string) {
  return value
    .replace(/https?:\/\/\S+/g, "[链接省略]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[邮箱省略]")
    .replace(/(?:\+?86[- ]?)?1[3-9]\d{9}/g, "[电话省略]")
    .replace(/(?:xsec_token|user_id|token)\s*[:=]\s*\S+/gi, "[凭据省略]")
    .slice(0, 220);
}
export function assessCollectedKnowledge(
  p: Programme,
  sources: Source[],
  questions: KnowledgeQuestion[],
) {
  const normal = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
  const schoolAliases = [
    ...(p.schoolAliases ?? []),
    ...p.aliases.filter((a) =>
      /大学|university|hkust|polyu|cuhk|cityu|hkbu|^hku$/i.test(a),
    ),
  ];
  const schoolKeys = [p.school, ...schoolAliases].map(normal).filter(Boolean),
    programmeKeys = [
      p.name,
      p.shortName,
      ...p.aliases.filter((a) => !schoolAliases.includes(a)),
    ]
      .map(normal)
      .filter((k) => k.length >= 2);
  const seenIds = new Set<string>();
  const relevant = sources.filter((source) => {
    const text = normal(source.title + " " + source.excerpt);
    if (
      !schoolKeys.some((k) => text.includes(k)) ||
      !programmeKeys.some((k) => text.includes(k)) ||
      seenIds.has(source.id)
    )
      return false;
    seenIds.add(source.id);
    return true;
  });
  const validIds = new Set(relevant.map((s) => s.id)),
    supported = questions
      .map((q) => ({
        ...q,
        sourceIds: q.sourceIds.filter((id) => validIds.has(id)),
      }))
      .filter((q) => q.sourceIds.length > 0);
  const themes = new Set(supported.map((q) => q.theme));
  return {
    sources: relevant,
    questions: supported,
    ready: relevant.length >= 3 && themes.size >= 3,
    themeCount: themes.size,
  };
}
export async function collectProgramme(
  store: Store,
  p: Programme,
  actor: string,
  fetcher: typeof fetch = fetch,
  origin?: { orderId: string; version: number; fence: () => Promise<unknown> },
) {
  if (p.sources?.length || p.status === "ready")
    throw new ApiError(
      409,
      "KNOWLEDGE_ALREADY_EXISTS",
      "已有专业资料，后续订单直接复用，不重复采集",
    );
  if (!store.env.TIKHUB_API_KEY)
    throw new ApiError(
      409,
      "COLLECTION_NOT_CONFIGURED",
      "尚未配置TikHub服务端密钥；可先导入已核查来源和题目",
    );
  const claim = await store.run(
    "INSERT OR IGNORE INTO collections(programme_id,status,data) VALUES(?,?,?)",
    p.id,
    "running",
    JSON.stringify({
      startedAt: now(),
      requests: 0,
      maxRequests: 6,
      orderId: origin?.orderId,
      inputVersion: origin?.version,
    }),
  );
  if (!claim.meta.changes)
    throw new ApiError(
      409,
      "COLLECTION_ALREADY_STARTED",
      "该项目已启动过首次采集，请检查已有结果或手动补充，不自动重复收费采集",
    );
  p = await store.programme(p.id);
  if (p.status === "paused") {
    await store.run(
      "UPDATE collections SET status='cancelled',data=? WHERE programme_id=?",
      JSON.stringify({
        cancelledAt: now(),
        requests: 0,
        code: "PROGRAMME_PAUSED",
      }),
      p.id,
    );
    throw new ApiError(
      409,
      "PROGRAMME_PAUSED",
      "项目已在采集开始前暂停，不会调用付费采集接口",
    );
  }
  if (p.sources?.length || p.status === "ready") {
    await store.run(
      "UPDATE collections SET status='skipped',data=? WHERE programme_id=?",
      JSON.stringify({
        skippedAt: now(),
        requests: 0,
        code: "KNOWLEDGE_ALREADY_EXISTS",
      }),
      p.id,
    );
    return p;
  }
  p.status = "collecting";
  p.version++;
  p.updatedAt = now();
  await store.programmeSave(p);
  let requests = 0;
  const sources: Source[] = [];
  async function call(endpoint: string, params: Record<string, string>) {
    if (requests >= 6)
      throw new ApiError(
        409,
        "COLLECTION_BUDGET",
        "首次采集已达到六次请求预算",
      );
    if (origin) await origin.fence();
    const counted = await store.run(
      "UPDATE collections SET data=json_set(data,'$.requests',COALESCE(json_extract(data,'$.requests'),0)+1) WHERE programme_id=? AND status='running' AND COALESCE(json_extract(data,'$.requests'),0)<6",
      p.id,
    );
    if (!counted.meta.changes)
      throw new ApiError(
        409,
        "COLLECTION_LEASE_LOST",
        "首次采集已终止，请运营者核查已有请求",
      );
    requests++;
    const url = new URL(
      "https://api.tikhub.io/api/v1/xiaohongshu/app_v2/" + endpoint,
    );
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetcher(url, {
      headers: { Authorization: "Bearer " + store.env.TIKHUB_API_KEY },
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok)
      throw new ApiError(
        502,
        "COLLECTION_PROVIDER_FAILED",
        "TikHub采集失败（HTTP " + res.status + "）；已记录本次请求，不自动重复",
      );
    const data = (await res.json()) as Node;
    if (data.code && data.code !== 200)
      throw new ApiError(
        502,
        "COLLECTION_PROVIDER_FAILED",
        "TikHub未返回有效结果，请检查账户与请求记录",
      );
    return data;
  }
  try {
    const shortKey = p.shortName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const queryName = /^(msc|ma|mba|meng|ms|phd|mres|mphil)$/.test(shortKey)
      ? p.name
      : p.shortName || p.name;
    const search = await call("search_notes", {
      keyword: p.school + " " + queryName + " 面试 面经",
      page: "1",
    });
    const cards = [
      ...new Map(notes(search).map((n) => [n.id as string, n])).values(),
    ].slice(0, 5);
    for (const card of cards) {
      const detail = await call("get_image_note_detail", {
        note_id: String(card.id),
      });
      const note = notes(detail).find((n) => n.id === card.id);
      if (!note) continue;
      const desc = String(note.desc ?? "");
      if (!/面试|面经|interview/i.test(desc + " " + note.title)) continue;
      const passages = desc
        .split(/[。\n！？!?]/)
        .filter((s) =>
          /面试|面经|问|介绍|why|project|python|sql|团队|职业|课程/i.test(s),
        );
      const excerpt = safeExcerpt(passages.length ? passages.join("；") : desc);
      if (!excerpt) continue;
      sources.push({
        id: "xhs-" + String(note.id),
        title: safeExcerpt(String(note.title ?? "历史面试资料")).slice(0, 120),
        url: "https://www.xiaohongshu.com/explore/" + note.id,
        excerpt,
        type: "待审核公开自述（未核验身份）",
      });
    }
    const questions: KnowledgeQuestion[] = [];
    const themes = [
      ["请简要介绍一下自己。", "Please introduce yourself.", "介绍|自介"],
      ["为什么申请这个专业？", "Why this programme?", "动机|why|Why"],
      [
        "请介绍一段与专业相关的项目经历。",
        "Tell us about your project experience.",
        "项目|实习|project",
      ],
      [
        "你使用过哪些工具和方法？",
        "Which tools and methods did you use?",
        "工具|Python|python|SQL|sql|方法",
      ],
    ];
    for (const [zh, en, pattern] of themes) {
      const sourceIds = sources
        .filter((s) => new RegExp(pattern).test(s.excerpt))
        .map((s) => s.id);
      if (sourceIds.length)
        questions.push({
          id: uid(),
          zh,
          en,
          theme: zh,
          sourceIds,
          intent:
            "根据来源短摘要归纳的标准化题意，并非逐字真题；准备个人行动、方法与局限",
        });
    }
    const quality = assessCollectedKnowledge(p, sources, questions);
    p.sources = quality.sources;
    p.questions = quality.questions;
    p.sourceCount = p.sources.length;
    p.questionCount = p.questions.length;
    p.status = quality.ready
      ? "ready"
      : p.sources.length
        ? "needs_review"
        : "insufficient";
    p.summary = `首次限额采集于${now().slice(0, 10)}，${requests}次请求；${p.sources.length}条不同来源短摘要、${quality.themeCount}个支持主题。不同来源不代表独立面试人数；问题为标准化归纳而非逐字真题。${quality.ready ? "学校与专业归属、至少三条不同来源及三个支持主题的自动检查已通过，后续订单复用。" : "自动归属或覆盖检查不足，需要运营者核查、补充或协商退款。"}历史资料不代表本次面试安排，不设自动复爬。`;
    p.version++;
    p.updatedAt = now();
    const published = await store.db.batch([
      store.db
        .prepare(
          "UPDATE programmes SET data=? WHERE id=? AND EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='running')",
        )
        .bind(JSON.stringify(p), p.id),
      store.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,?,data FROM programmes WHERE id=? AND data=?",
        )
        .bind(p.id + "-" + p.version, p.version, p.id, JSON.stringify(p)),
      store.db
        .prepare(
          "UPDATE collections SET status='completed',data=json_patch(data,?) WHERE programme_id=? AND status='running' AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND data=?)",
        )
        .bind(
          JSON.stringify({
            completedAt: now(),
            requests,
            maxRequests: 6,
            sourceCount: p.sources.length,
            knowledgeVersion: p.version,
          }),
          p.id,
          p.id,
          JSON.stringify(p),
        ),
    ]);
    if (!published[0].meta.changes || !published[2].meta.changes)
      throw new ApiError(
        409,
        "COLLECTION_LEASE_LOST",
        "首次采集已终止，请核查已有结果",
      );
    await store.audit(actor, "collect_programme_once", p.id);
    const { resumeWaitingProgramme } = await import("./process");
    await resumeWaitingProgramme(store, p.id);
    return p;
  } catch (error) {
    const live = await store.first<{ status: string }>(
      "SELECT status FROM collections WHERE programme_id=?",
      p.id,
    );
    if (live?.status !== "running") throw error;
    p.version++;
    p.status = "insufficient";
    p.sources = sources;
    p.sourceCount = sources.length;
    p.summary =
      "首次采集未完成，已保留可用短摘要。请检查本次记录并手动完善，避免重复收费。";
    p.updatedAt = now();
    await store.db.batch([
      store.db
        .prepare(
          "UPDATE programmes SET data=? WHERE id=? AND EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='running')",
        )
        .bind(JSON.stringify(p), p.id),
      store.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,?,data FROM programmes WHERE id=? AND data=?",
        )
        .bind(p.id + "-" + p.version, p.version, p.id, JSON.stringify(p)),
      store.db
        .prepare(
          "UPDATE collections SET status='failed',data=json_patch(data,?) WHERE programme_id=? AND status='running' AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND data=?)",
        )
        .bind(
          JSON.stringify({
            failedAt: now(),
            requests,
            maxRequests: 6,
            code: error instanceof ApiError ? error.code : "COLLECTION_FAILED",
            knowledgeVersion: p.version,
          }),
          p.id,
          p.id,
          JSON.stringify(p),
        ),
    ]);
    await store.audit(actor, "collect_programme_failed", p.id);
    throw error instanceof ApiError
      ? error
      : new ApiError(
          502,
          "COLLECTION_FAILED",
          "首次采集失败，请手动核查已有记录",
        );
  }
}
