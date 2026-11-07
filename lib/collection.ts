import { ApiError } from "./core";
import { now, uid } from "./store";
import type { Store } from "./store";
import type { Programme, Source, KnowledgeQuestion } from "./types";
import { buildCollectionKeywords } from "./collection-keyword";
import { extractWrittenExam } from "./written-exam";
import { readPostImages } from "./post-images";
import {
  schoolCatalogue,
  matchesProgrammeSchool,
  schoolSearchNames,
} from "./schools";
type Node = Record<string, unknown>;
const RESULTS_PER_KEYWORD = 30;
const MAX_SEARCH_PAGES = RESULTS_PER_KEYWORD;
const MAX_REQUESTS = 2 * MAX_SEARCH_PAGES + 2 * RESULTS_PER_KEYWORD;
type SearchRun = {
  keyword: string;
  pages: number;
  results: { noteId: string; rank: number; url: string }[];
  stopReason?: "limit" | "exhausted" | "no_progress" | "page_limit";
};
function pagination(value: Node): Node {
  const result: Node = {};
  let current: Node | undefined = value;
  while (current) {
    for (const key of [
      "search_id",
      "search_session_id",
      "next_page",
      "has_more",
    ])
      if (current[key] !== undefined) result[key] = current[key];
    const child: unknown = current.data ?? current.result;
    current =
      child && typeof child === "object" && !Array.isArray(child)
        ? (child as Node)
        : undefined;
  }
  return result;
}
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
    .replace(/(?:xsec_token|user_id|token)\s*[:=]\s*\S+/gi, "[凭据省略]");
}
export function assessCollectedKnowledge(
  p: Programme,
  sources: Source[],
  questions: KnowledgeQuestion[],
) {
  const normal = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
  const school = schoolCatalogue.find((s) => matchesProgrammeSchool(p, s));
  const schoolAliases = [
    ...(school ? schoolSearchNames(school) : []),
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
    const text = normal(
      [
        source.title,
        source.content ?? source.excerpt,
        ...(source.images ?? []).map((i) => i.text ?? ""),
      ].join(" "),
    );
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
      maxRequests: MAX_REQUESTS,
      resultsPerKeyword: RESULTS_PER_KEYWORD,
      searchPolicy: "school-programme-abbreviations-two-queries-top30-v1",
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
  const searchRuns: SearchRun[] = [];
  let detailCount = 0;
  const sources: Source[] = [];
  const writtenRecords: {
    sourceId: string;
    text: string;
    imageIndex?: number;
  }[] = [];
  const imageDeadline = Date.now() + 450000;
  let incompleteImages = false;
  const imageFence = async () => {
    await origin?.fence();
    const live = await store.first<{ status: string }>(
      "SELECT status FROM collections WHERE programme_id=?",
      p.id,
    );
    if (live?.status !== "running")
      throw new ApiError(
        409,
        "COLLECTION_LEASE_LOST",
        "采集已终止，不再读取或识别图片",
      );
  };
  async function call(endpoint: string, params: Record<string, string>) {
    if (requests >= MAX_REQUESTS)
      throw new ApiError(
        409,
        "COLLECTION_BUDGET",
        "首次采集已达到两组各30条结果的请求预算",
      );
    if (origin) await origin.fence();
    const counted = await store.run(
      "UPDATE collections SET data=json_set(data,'$.requests',COALESCE(json_extract(data,'$.requests'),0)+1) WHERE programme_id=? AND status='running' AND COALESCE(json_extract(data,'$.requests'),0)<?",
      p.id,
      MAX_REQUESTS,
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
    const keywords = buildCollectionKeywords(p);
    await store.run(
      "UPDATE collections SET data=json_patch(data,?) WHERE programme_id=? AND status='running'",
      JSON.stringify({ keyword: keywords[0], keywords, sortType: "general" }),
      p.id,
    );
    const cards = new Map<string, Node>();
    for (const keyword of keywords) {
      const run: SearchRun = { keyword, pages: 0, results: [] };
      searchRuns.push(run);
      const seen = new Set<string>();
      let page = 1;
      const session: Record<string, string> = {};
      for (let attempt = 0; attempt < MAX_SEARCH_PAGES; attempt++) {
        const search = await call("search_notes", {
          keyword,
          page: String(page),
          sort_type: "general",
          ...session,
        });
        run.pages++;
        const before = seen.size;
        const pageCards = [
          ...new Map(notes(search).map((n) => [n.id as string, n])).values(),
        ];
        for (const card of pageCards) {
          const id = String(card.id);
          if (seen.has(id)) continue;
          seen.add(id);
          run.results.push({
            noteId: id,
            rank: run.results.length + 1,
            url: "https://www.xiaohongshu.com/explore/" + id,
          });
          if (!cards.has(id)) cards.set(id, card);
          if (seen.size === RESULTS_PER_KEYWORD) break;
        }
        const paging = pagination(search);
        if (page === 1) {
          for (const key of ["search_id", "search_session_id"])
            if (typeof paging[key] === "string" && paging[key])
              session[key] = paging[key] as string;
        }
        const exhausted =
          paging.has_more === false ||
          paging.has_more === 0 ||
          paging.next_page === 0 ||
          paging.next_page === "0";
        if (seen.size >= RESULTS_PER_KEYWORD) run.stopReason = "limit";
        else if (!pageCards.length || exhausted) run.stopReason = "exhausted";
        else if (seen.size === before) run.stopReason = "no_progress";
        else if (
          !Object.keys(session).length &&
          paging.has_more !== true &&
          paging.has_more !== 1 &&
          paging.next_page === undefined
        )
          run.stopReason = "exhausted";
        else if (attempt + 1 === MAX_SEARCH_PAGES)
          run.stopReason = "page_limit";
        await store.run(
          "UPDATE collections SET data=json_patch(data,?) WHERE programme_id=? AND status='running'",
          JSON.stringify({ searches: searchRuns, candidateCount: cards.size }),
          p.id,
        );
        if (run.stopReason) break;
        if (!session.search_id || !session.search_session_id)
          throw new ApiError(
            502,
            "COLLECTION_PAGINATION_MISSING",
            "搜索仍有后续结果但缺少翻页会话，请核查已保存记录",
          );
        const next = Number(paging.next_page);
        page = Number.isInteger(next) && next > page ? next : page + 1;
      }
    }
    for (const card of cards.values()) {
      detailCount++;
      const detail = await call("get_image_note_detail", {
        note_id: String(card.id),
      });
      const note = notes(detail).find((n) => n.id === card.id);
      if (!note) continue;
      const bodyText = String(note.desc ?? "");
      const images = await readPostImages({
        env: store.env,
        noteId: String(note.id),
        note,
        fetcher,
        fence: imageFence,
        deadline: imageDeadline,
      });
      incompleteImages ||= images.some(
        (i) => i.status === "failed" || i.status === "unavailable",
      );
      const desc = [bodyText, ...images.map((i) => i.text ?? "")].join("\n");
      if (
        !/面试|面经|笔试|interview|written\s*(?:test|exam)/i.test(
          desc + " " + note.title,
        )
      )
        continue;
      const excerpt = safeExcerpt(
        desc.trim() ||
          (images.length ? "本帖正文未提供文字，配图识别状态见来源记录。" : ""),
      ).slice(0, 220);
      if (!excerpt) continue;
      sources.push({
        id: "xhs-" + String(note.id),
        title: safeExcerpt(String(note.title ?? "历史面试资料")).slice(0, 120),
        url: "https://www.xiaohongshu.com/explore/" + note.id,
        excerpt,
        content: safeExcerpt(bodyText),
        type: "待审核公开自述（未核验身份）",
        ...(images.length ? { images } : {}),
      });
      writtenRecords.push({
        sourceId: "xhs-" + String(note.id),
        text: safeExcerpt(bodyText),
      });
      for (const image of images)
        if (image.text)
          writtenRecords.push({
            sourceId: "xhs-" + String(note.id),
            text: image.text,
            imageIndex: image.index,
          });
    }
    let questions: KnowledgeQuestion[] = [];
    if (store.env.REPORT_FORMAT_VERSION !== "4") {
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
          .filter((s) =>
            new RegExp(pattern).test(
              [s.excerpt, ...(s.images ?? []).map((i) => i.text ?? "")].join(
                "\n",
              ),
            ),
          )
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
    } else {
      // Preserve explicit questions for review; semantic curation determines actual categories.
      questions = sources.flatMap((source) =>
        [
          source.content ?? source.excerpt,
          ...(source.images ?? []).map((i) => i.text ?? ""),
        ]
          .join("\n")
          .split(/\n/)
          .filter((line) => /[?\uff1f]/.test(line) && line.length < 800)
          .map((zh) => ({
            id: uid(),
            zh,
            en: zh,
            theme: "\u5f85\u6574\u7406",
            sourceIds: [source.id],
            intent: "\u539f\u6587\u95ee\u9898\u5f85\u6838\u9a8c",
          })),
      );
    }
    const quality = assessCollectedKnowledge(p, sources, questions);
    const relevant = new Set(quality.sources.map((s) => s.id));
    p.writtenExam = extractWrittenExam(
      writtenRecords.filter((r) => relevant.has(r.sourceId)),
    );
    p.sources = quality.sources;
    p.questions = quality.questions;
    p.sourceCount = p.sources.length;
    p.questionCount = p.questions.length;
    const imagesComplete =
      !incompleteImages &&
      p.sources.every(
        (s) =>
          !s.images?.some(
            (i) => i.status === "failed" || i.status === "unavailable",
          ),
      );
    const searchesComplete = searchRuns.every(
      (run) => run.stopReason === "limit" || run.stopReason === "exhausted",
    );
    p.status =
      quality.ready && imagesComplete && searchesComplete
        ? "ready"
        : p.sources.length || incompleteImages || !searchesComplete
          ? "needs_review"
          : "insufficient";
    p.summary = `首次采集于${now().slice(0, 10)}，两组关键词各读取前30条搜索结果（不足30条按实际返回），合并去重${cards.size}篇、读取${detailCount}篇详情，${requests}次TikHub请求；${p.sources.length}条不同来源短摘要、${quality.themeCount}个支持主题。不同来源不代表独立面试人数；口头问题为标准化归纳而非逐字真题，笔试回忆独立保存。${p.status === "ready" ? "学校与专业归属、至少三条不同来源及三个支持主题的自动检查已通过，后续订单复用。" : "搜索、自动归属、覆盖或图片读取检查未通过，需要运营者核查、补充或协商退款。"}历史资料不代表本次面试安排，不设自动复爬。`;
    if (
      store.env.REPORT_FORMAT_VERSION === "4" &&
      (await store.settings()).providerConfigured &&
      p.sources.length &&
      imagesComplete &&
      searchesComplete
    ) {
      try {
        const { curateKnowledge } = await import("./knowledge-curation");
        p = await curateKnowledge(store, p, fetcher);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        p.status = "needs_review";
      }
    }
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
            maxRequests: MAX_REQUESTS,
            searches: searchRuns,
            candidateCount: cards.size,
            detailCount,
            sourceCount: p.sources?.length ?? 0,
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
            maxRequests: MAX_REQUESTS,
            searches: searchRuns,
            detailCount,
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
