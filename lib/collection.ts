import { taskHeartbeat } from "./task-heartbeat";
import { imageReadComplete } from "./post-image-status";
import { ApiError } from "./core";
import { now, uid } from "./store";
import type { Store } from "./store";
import type { Programme, Source, KnowledgeQuestion } from "./types";
import { buildCollectionKeywords } from "./collection-keyword";
import { isHkuCsProgramme, sharedKnowledgeView } from "./shared-knowledge";
import { resolveOrderProgramme } from "./order-programme";
import { extractWrittenExam } from "./written-exam";
import { imageUrl, readPostImages, savePostImageManifest } from "./post-images";
import { CollectionArchive } from "./collection-archive";
import {
  applyInterviewQuestionMinimum,
  assertProgrammeAvailable,
  isProgrammeUnavailable,
} from "./programme-availability";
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
  const decisions = new Map<
    string,
    { included: boolean; code: string; reason: string }
  >();
  const relevant = sources.filter((source) => {
    const text = normal(
      [
        source.title,
        source.content ?? source.excerpt,
        ...(source.images ?? []).map((i) => i.text ?? ""),
      ].join(" "),
    );
    const code = !schoolKeys.some((k) => text.includes(k))
      ? "SCHOOL_NOT_MATCHED"
      : !programmeKeys.some((k) => text.includes(k))
        ? "PROGRAMME_NOT_MATCHED"
        : seenIds.has(source.id)
          ? "DUPLICATE_SOURCE"
          : "ATTRIBUTION_MATCHED";
    const reason =
      code === "SCHOOL_NOT_MATCHED"
        ? "现有标题、正文及可用图片文字未匹配目标学校"
        : code === "PROGRAMME_NOT_MATCHED"
          ? "现有标题、正文及可用图片文字未匹配目标专业"
          : code === "DUPLICATE_SOURCE"
            ? "相同帖子ID已处理，不重复纳入"
            : "学校与专业归属匹配，进入内容核验";
    decisions.set(source.id, {
      included: code === "ATTRIBUTION_MATCHED",
      code,
      reason,
    });
    if (code !== "ATTRIBUTION_MATCHED") return false;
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
    decisions,
  };
}
export async function collectProgramme(
  store: Store,
  p: Programme,
  actor: string,
  fetcher: typeof fetch = fetch,
  origin?: { orderId: string; version: number; fence: () => Promise<unknown> },
  options: {
    recollect?: { idempotencyKey: string; expectedVersion: number };
    imageMode?: "read" | "cached-only";
  } = {},
) {
  if (isHkuCsProgramme(p)) {
    const shared = await resolveOrderProgramme(store, { programmeId: p.id });
    p = sharedKnowledgeView(await store.programme(shared.id));
    if (!options.recollect && (p.sources?.length || p.status === "ready"))
      return p;
  }
  if (!options.recollect) assertProgrammeAvailable(p);
  if (!options.recollect && (p.sources?.length || p.status === "ready"))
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
  if (!store.env.BUCKET)
    throw new ApiError(
      503,
      "COLLECTION_ARCHIVE_REQUIRED",
      "原始资料存储未配置，不能启动收费采集",
    );
  // Check the archive migration before consuming any provider request.
  await store.first("SELECT id FROM collection_runs LIMIT 1");
  const runId = options.recollect?.idempotencyKey ?? uid();
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(runId))
    throw new ApiError(400, "INVALID_COLLECTION_KEY", "采集批次标识无效");
  if (options.recollect) {
    const priorRun = await store.first<{
      programme_id: string;
      status: string;
    }>("SELECT programme_id,status FROM collection_runs WHERE id=?", runId);
    if (priorRun) {
      if (priorRun.programme_id !== p.id)
        throw new ApiError(
          409,
          "COLLECTION_KEY_CONFLICT",
          "该采集标识已用于其他专业",
        );
      if (priorRun.status === "completed") return store.programme(p.id);
      throw new ApiError(
        409,
        "COLLECTION_ALREADY_STARTED",
        "该批次已执行，不自动重复收费请求，请查看采集台账",
      );
    }
    if (p.version !== options.recollect.expectedVersion)
      throw new ApiError(
        409,
        "PROGRAMME_CHANGED",
        "专业版本已变化，请刷新后重新发起更新",
      );
  }
  const initialRunData = JSON.stringify({
    runId,
    startedAt: now(),
    heartbeatAt: now(),
    requests: 0,
    maxRequests: MAX_REQUESTS,
    resultsPerKeyword: RESULTS_PER_KEYWORD,
    searchPolicy: "school-programme-abbreviations-two-queries-top30-v1",
    archivePolicy: "archive-before-filter-v1",
    imageMode: options.imageMode ?? "read",
    explicitlyRecollected: Boolean(options.recollect),
    orderId: origin?.orderId,
    inputVersion: origin?.version,
  });
  let claim;
  if (options.recollect) {
    const old = await store.first<{ status: string; data: string }>(
      "SELECT status,data FROM collections WHERE programme_id=?",
      p.id,
    );
    if (!old || old.status === "running")
      throw new ApiError(
        409,
        "COLLECTION_ALREADY_STARTED",
        "没有可更新的已结束采集，或当前采集正在运行",
      );
    const oldData = JSON.parse(old.data);
    const previousRunId = oldData.runId ?? "legacy-" + uid();
    const statements = await store.db.batch([
      store.db
        .prepare(
          "INSERT OR IGNORE INTO collection_runs(id,programme_id,status,created_at,data) SELECT ?,programme_id,status,?,? FROM collections WHERE programme_id=? AND status!='running' AND data=?",
        )
        .bind(
          previousRunId,
          oldData.startedAt ?? now(),
          JSON.stringify({ ...oldData, legacyMetadataOnly: !oldData.runId }),
          p.id,
          old.data,
        ),
      store.db
        .prepare(
          "INSERT OR IGNORE INTO collection_runs(id,programme_id,status,created_at,data) SELECT ?,programme_id,'running',?,? FROM collections WHERE programme_id=? AND status!='running' AND data=? AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND json_extract(data,'$.version')=?)",
        )
        .bind(
          runId,
          now(),
          JSON.stringify({
            actor,
            imageMode: options.imageMode ?? "read",
            policy: "archive-before-filter-v1",
          }),
          p.id,
          old.data,
          p.id,
          options.recollect.expectedVersion,
        ),
      store.db
        .prepare(
          "UPDATE collections SET status='running',data=? WHERE programme_id=? AND status!='running' AND data=? AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND json_extract(data,'$.version')=?) AND EXISTS(SELECT 1 FROM collection_runs WHERE id=? AND programme_id=? AND status='running')",
        )
        .bind(
          initialRunData,
          p.id,
          old.data,
          p.id,
          options.recollect.expectedVersion,
          runId,
          p.id,
        ),
    ]);
    claim = statements[2];
  } else
    claim = await store.run(
      "INSERT OR IGNORE INTO collections(programme_id,status,data) VALUES(?,?,?)",
      p.id,
      "running",
      initialRunData,
    );
  if (!claim.meta.changes)
    throw new ApiError(
      409,
      "COLLECTION_ALREADY_STARTED",
      "该项目已启动过首次采集，请检查已有结果或手动补充，不自动重复收费采集",
    );
  const archive = new CollectionArchive(store, runId);
  await archive.start(p.id, actor, options.imageMode ?? "read");
  p = sharedKnowledgeView(await store.programme(p.id));
  if (p.status === "paused") {
    await store.run(
      "UPDATE collections SET status='cancelled',data=json_patch(data,?) WHERE programme_id=?",
      JSON.stringify({
        cancelledAt: now(),
        requests: 0,
        code: "PROGRAMME_PAUSED",
      }),
      p.id,
    );
    await archive.finish("cancelled", {
      code: "PROGRAMME_PAUSED",
      requests: 0,
    });
    throw new ApiError(
      409,
      "PROGRAMME_PAUSED",
      "项目已在采集开始前暂停，不会调用付费采集接口",
    );
  }
  if (!options.recollect && (p.sources?.length || p.status === "ready")) {
    await store.run(
      "UPDATE collections SET status='skipped',data=json_patch(data,?) WHERE programme_id=?",
      JSON.stringify({
        skippedAt: now(),
        requests: 0,
        code: "KNOWLEDGE_ALREADY_EXISTS",
      }),
      p.id,
    );
    await archive.finish("skipped", {
      code: "KNOWLEDGE_ALREADY_EXISTS",
      requests: 0,
    });
    return p;
  }
  const previousKnowledge = options.recollect ? structuredClone(p) : undefined;
  if (options.recollect) {
    p = {
      ...p,
      sources: [],
      questions: [],
      sourceCount: 0,
      questionCount: 0,
      writtenExam: undefined,
      interviewFlow: undefined,
      formatVersion: undefined,
      unavailability: undefined,
      questionMinimumPolicy: undefined,
    };
  }
  p.status = "collecting";
  p.version++;
  p.updatedAt = now();
  // A refresh does not revoke or reopen the last verified library while new
  // evidence is still being captured/curated. Keep that published snapshot live.
  await store.programmeSave(
    previousKnowledge
      ? { ...previousKnowledge, version: p.version, updatedAt: p.updatedAt }
      : p,
  );
  let requests = 0;
  const searchRuns: SearchRun[] = [];
  let detailCount = 0;
  let incompleteDetails = false;
  let verifiedCuration = false;
  let candidateKnowledgeKey: string | undefined;
  const sources: Source[] = [];
  const writtenRecords: {
    sourceId: string;
    text: string;
    imageIndex?: number;
  }[] = [];
  let incompleteImages = false;
  const pendingImageNoteIds: string[] = [];
  const heartbeat = taskHeartbeat(async () => {
    await origin?.fence();
    const renewed = await store.run(
      "UPDATE collections SET data=json_set(data,'$.heartbeatAt',?) WHERE programme_id=? AND status='running' AND json_extract(data,'$.runId')=?",
      now(),
      p.id,
      runId,
    );
    if (!renewed.meta.changes)
      throw new ApiError(
        409,
        "COLLECTION_LEASE_LOST",
        "采集已终止，不再读取或识别图片",
      );
  });
  const imageFence = heartbeat.check;
  let lastRequestId = "";
  async function call(endpoint: string, params: Record<string, string>) {
    if (requests >= MAX_REQUESTS)
      throw new ApiError(
        409,
        "COLLECTION_BUDGET",
        "首次采集已达到两组各30条结果的请求预算",
      );
    await imageFence();
    const counted = await store.run(
      "UPDATE collections SET data=json_set(data,'$.requests',COALESCE(json_extract(data,'$.requests'),0)+1) WHERE programme_id=? AND status='running' AND json_extract(data,'$.runId')=? AND COALESCE(json_extract(data,'$.requests'),0)<?",
      p.id,
      runId,
      MAX_REQUESTS,
    );
    if (!counted.meta.changes)
      throw new ApiError(
        409,
        "COLLECTION_LEASE_LOST",
        "首次采集已终止，请运营者核查已有请求",
      );
    requests++;
    lastRequestId = await archive.beginRequest(requests, endpoint, params);
    if (endpoint === "get_image_note_detail")
      await archive.patchPost(params.note_id, { requestId: lastRequestId });
    const url = new URL(
      "https://api.tikhub.io/api/v1/xiaohongshu/app_v2/" + endpoint,
    );
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    let res: Response;
    try {
      res = await heartbeat.fetcher(fetcher)(url, {
        headers: { Authorization: "Bearer " + store.env.TIKHUB_API_KEY },
      });
    } catch {
      await archive.requestFailure(lastRequestId, "COLLECTION_NETWORK_FAILED");
      throw new ApiError(
        502,
        "COLLECTION_NETWORK_FAILED",
        "采集请求连接未完成，已记录本次尝试，不自动重复收费请求",
      );
    }
    const data = await archive.captureResponse(lastRequestId, res);
    if (!res.ok) {
      await archive.requestFailure(lastRequestId, "HTTP_" + res.status);
      throw new ApiError(
        502,
        "COLLECTION_PROVIDER_FAILED",
        "TikHub采集失败（HTTP " + res.status + "）；已记录本次请求，不自动重复",
      );
    }
    if (data.code && data.code !== 200) {
      await archive.requestFailure(lastRequestId, "PROVIDER_CODE_" + data.code);
      throw new ApiError(
        502,
        "COLLECTION_PROVIDER_FAILED",
        "TikHub未返回有效结果，请检查账户与请求记录",
      );
    }
    return data;
  }
  try {
    const keywords = buildCollectionKeywords(p);
    await store.run(
      "UPDATE collections SET data=json_patch(data,?) WHERE programme_id=? AND status='running' AND json_extract(data,'$.runId')=?",
      JSON.stringify({ keyword: keywords[0], keywords, sortType: "general" }),
      p.id,
      runId,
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
          "UPDATE collections SET data=json_patch(data,?) WHERE programme_id=? AND status='running' AND json_extract(data,'$.runId')=?",
          JSON.stringify({ searches: searchRuns, candidateCount: cards.size }),
          p.id,
          runId,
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
    for (const card of cards.values())
      await archive.register(String(card.id), String(card.title ?? ""));
    const captured: { note: Node; bodyText: string }[] = [];
    // Fetch and durably archive every detail before OCR or any content filter.
    for (const card of cards.values()) {
      detailCount++;
      let detail: Node;
      try {
        detail = await call("get_image_note_detail", {
          note_id: String(card.id),
        });
      } catch (error) {
        await archive.decide(String(card.id), {
          stage: "capture",
          status: "review",
          code:
            error instanceof ApiError ? error.code : "DETAIL_REQUEST_FAILED",
          reason:
            "详情请求未完成，保留请求与原始响应记录供核查，不判为无关帖子；" +
            (error instanceof ApiError ? error.message : "处理异常"),
        });
        throw error;
      }
      const note = notes(detail).find((n) => n.id === card.id);
      await archive.patchPost(String(card.id), { requestId: lastRequestId });
      if (!note) {
        incompleteDetails = true;
        await archive.decide(String(card.id), {
          stage: "capture",
          status: "review",
          code: "DETAIL_PARSE_FAILED",
          reason: "原始响应已保存，但未解析到匹配的帖子，不能判为无关内容",
        });
        continue;
      }
      const bodyText = String(note.desc ?? "");
      const entries = Array.isArray(note.images_list)
        ? note.images_list
        : Array.isArray(note.image_list)
          ? note.image_list
          : [];
      await archive.patchPost(String(note.id), {
        title: String(note.title ?? ""),
        content: bodyText,
        capturedAt: now(),
        imageCount: entries.length,
      });
      await archive.decide(String(note.id), {
        stage: "capture",
        status: "pending",
        code: "BODY_SAVED",
        reason: "正文和原始响应已存档，尚未做内容筛选",
      });
      // Keep only the data needed for recovery, never authors or share tokens.
      await imageFence();
      await store.env.BUCKET?.put(
        `post-ocr/${note.id}/note.json`,
        JSON.stringify({
          id: note.id,
          title: safeExcerpt(String(note.title ?? "")),
          content: safeExcerpt(bodyText),
        }),
      );
      await savePostImageManifest(
        store.env,
        String(note.id),
        entries.map((value) => {
          const entry = value as Node;
          return (
            imageUrl(entry?.original) ??
            imageUrl(entry?.url_size_large) ??
            imageUrl(entry?.url)
          );
        }),
        imageFence,
      );
      captured.push({ note, bodyText });
    }
    for (const { note, bodyText } of captured) {
      await imageFence();
      const entries = Array.isArray(note.images_list)
        ? note.images_list
        : Array.isArray(note.image_list)
          ? note.image_list
          : [];
      let images: NonNullable<Source["images"]>;
      if (options.imageMode === "cached-only") {
        images = [];
        const skipped: number[] = [];
        for (let index = 1; index <= entries.length; index++) {
          const saved = await store.env.BUCKET!.get(
            `post-ocr/${note.id}/${index}.image.json`,
          );
          const image = saved
            ? JSON.parse(new TextDecoder().decode(await saved.arrayBuffer()))
            : undefined;
          if (image && image.index === index && imageReadComplete(image))
            images.push(image);
          else skipped.push(index);
        }
        await archive.patchPost(String(note.id), { skippedImages: skipped });
      } else
        images = await readPostImages({
          env: store.env,
          noteId: String(note.id),
          note,
          fetcher,
          fence: imageFence,
        });
      incompleteImages ||= images.some((i) => !imageReadComplete(i));
      if (images.some((image) => !imageReadComplete(image)))
        pendingImageNoteIds.push(String(note.id));
      const desc = [bodyText, ...images.map((i) => i.text ?? "")].join("\n");
      if (
        !/面试|面经|笔试|interview|written\s*(?:test|exam)/i.test(
          desc + " " + note.title,
        )
      ) {
        const unread = images.some((i) => !imageReadComplete(i));
        await archive.decide(String(note.id), {
          stage: "keywords",
          status: unread ? "review" : "excluded",
          code: unread ? "IMAGE_READ_PENDING" : "NO_INTERVIEW_CONTENT",
          reason: unread
            ? "已存正文未命中面经关键词，图片尚未读完，保留待核验"
            : "标题、正文及本次可用图片文字未出现面试、面经或笔试相关内容",
        });
        continue;
      }
      const excerpt = safeExcerpt(
        desc.trim() ||
          (images.length ? "本帖正文未提供文字，配图识别状态见来源记录。" : ""),
      ).slice(0, 220);
      if (!excerpt) {
        await archive.decide(String(note.id), {
          stage: "keywords",
          status: "excluded",
          code: "EMPTY_CONTENT",
          reason: "原始响应和空正文已保存，未获得可用于整理的文字内容",
        });
        continue;
      }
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
    for (const source of sources) {
      const decision = quality.decisions.get(source.id)!;
      const unread = source.images?.some((i) => !imageReadComplete(i));
      await archive.decide(source.id.replace(/^xhs-/, ""), {
        stage: "attribution",
        status: decision.included ? "included" : unread ? "review" : "excluded",
        code: decision.code,
        reason:
          decision.reason +
          (unread && !decision.included
            ? "；图片尚未完整读取，结论保留待复核"
            : ""),
      });
    }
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
      p.sources.every((s) => !s.images?.some((i) => !imageReadComplete(i)));
    const searchesComplete =
      searchRuns.every(
        (run) => run.stopReason === "limit" || run.stopReason === "exhausted",
      ) && !incompleteDetails;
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
        p = await curateKnowledge(store, p, heartbeat.fetcher(fetcher));
        verifiedCuration = true;
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        p.status = "needs_review";
        for (const source of quality.sources)
          await archive.decide(source.id.replace(/^xhs-/, ""), {
            stage: "curation",
            status: "review",
            code: error.code,
            reason: "内容整理核验尚未通过：" + error.message,
          });
      }
    }
    if (
      (!previousKnowledge || verifiedCuration) &&
      imagesComplete &&
      searchesComplete &&
      (p.status === "ready" || !p.sources?.length)
    ) {
      p = applyInterviewQuestionMinimum(p);
    }
    if (previousKnowledge && !verifiedCuration) {
      candidateKnowledgeKey = `collection-archive/${runId}/candidate-knowledge.json`;
      await store.env.BUCKET!.put(
        candidateKnowledgeKey,
        JSON.stringify({ ...p, status: "needs_review" }),
      );
      const capturedVersion = p.version;
      p = { ...previousKnowledge, version: capturedVersion };
    }
    p.version++;
    p.updatedAt = now();
    await imageFence();
    const published = await store.db.batch([
      store.db
        .prepare(
          "UPDATE programmes SET data=? WHERE id=? AND EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='running' AND json_extract(collections.data,'$.runId')=?)",
        )
        .bind(JSON.stringify(p), p.id, runId),
      store.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,?,data FROM programmes WHERE id=? AND data=?",
        )
        .bind(p.id + "-" + p.version, p.version, p.id, JSON.stringify(p)),
      store.db
        .prepare(
          "UPDATE collections SET status='completed',data=json_patch(data,?) WHERE programme_id=? AND status='running' AND json_extract(collections.data,'$.runId')=? AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND data=?)",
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
            interviewQuestionCount: p.unavailability?.interviewQuestionCount,
            unavailableReason: p.unavailability?.code,
            knowledgeVersion: p.version,
            pendingImageNoteIds,
            readsComplete: searchesComplete,
            candidateKnowledgeKey,
            publication: candidateKnowledgeKey
              ? "held-for-review"
              : "published",
          }),
          p.id,
          runId,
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
    await archive.finish("completed", {
      requests,
      searches: searchRuns,
      candidateCount: cards.size,
      detailCount,
      sourceCount: p.sourceCount,
      knowledgeVersion: p.version,
      candidateKnowledgeKey,
      publication: candidateKnowledgeKey ? "held-for-review" : "published",
    });
    if (isProgrammeUnavailable(p)) {
      const { refundUnavailableProgrammeOrders } = await import(
        "./knowledge-refund"
      );
      await refundUnavailableProgrammeOrders(store, p);
    }
    const { resumeWaitingProgramme } = await import("./process");
    await resumeWaitingProgramme(store, p.id);
    return p;
  } catch (error) {
    const live = await store.first<{ status: string }>(
      "SELECT status FROM collections WHERE programme_id=? AND json_extract(data,'$.runId')=?",
      p.id,
      runId,
    );
    if (live?.status !== "running") {
      await archive.finish("cancelled", {
        requests,
        detailCount,
        errorCode: "COLLECTION_LEASE_LOST",
      });
      throw error;
    }
    await archive.finish("failed", {
      requests,
      detailCount,
      errorCode: error instanceof ApiError ? error.code : "COLLECTION_FAILED",
    });
    p.version++;
    if (previousKnowledge) p = { ...previousKnowledge, version: p.version };
    else {
      p.status = "insufficient";
      p.sources = sources;
      p.sourceCount = sources.length;
      p.summary =
        "首次采集未完成，已保留原始响应与正文。请检查本次记录，避免重复收费。";
    }
    p.updatedAt = now();
    await store.db.batch([
      store.db
        .prepare(
          "UPDATE programmes SET data=? WHERE id=? AND EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='running' AND json_extract(collections.data,'$.runId')=?)",
        )
        .bind(JSON.stringify(p), p.id, runId),
      store.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,?,data FROM programmes WHERE id=? AND data=?",
        )
        .bind(p.id + "-" + p.version, p.version, p.id, JSON.stringify(p)),
      store.db
        .prepare(
          "UPDATE collections SET status='failed',data=json_patch(data,?) WHERE programme_id=? AND status='running' AND json_extract(collections.data,'$.runId')=? AND EXISTS(SELECT 1 FROM programmes WHERE id=? AND data=?)",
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
          runId,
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
  } finally {
    await heartbeat.stop();
  }
}
