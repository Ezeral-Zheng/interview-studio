import { taskHeartbeat } from "./task-heartbeat";
import { invalidateGenerationCheckpoints } from "./generation-artifacts";
import {
  assertProcessable,
  assertMaterialsSubmitted,
  canPublish,
  checkReport,
  ApiError,
} from "./core";
import { Store, uid, now } from "./store";
import { parseMaterial } from "./parser";
import { parseWithBaidu, usesBaidu, type StoredMaterial } from "./baidu-parser";
import { generateReport, auditReport } from "./model";
import { makeSampleReport } from "./sample";
import { knowledgeQuestions } from "./document-format";
import { attachWrittenExam } from "./written-exam";
import { ensureCurrentKnowledge } from "./knowledge-curation";
import { isHkuCsProgramme, sharedKnowledgeView } from "./shared-knowledge";
import { resolveOrderProgramme } from "./order-programme";
import { makeProgrammeSummary } from "./programme-summary";
import {
  refundUnavailableKnowledge,
  refundUnavailableProgrammeOrders,
} from "./knowledge-refund";
import {
  isProgrammeUnavailable,
  programmeUnavailableMessage,
} from "./programme-availability";
import type { Job, Material, Report, Order } from "./types";
import {
  orderTokenBudget,
  usageJobDataSql,
  reserveUsage,
  reconcileUsage,
  usageTotals,
} from "./usage";
import { assertWorkLease, enqueueWork, type WorkLease } from "./work-queue";
import { reviewableParseError } from "./material-review";
import { knowledgePreparationIssues } from "./knowledge-preparation";
import { hasUnreadPostImages } from "./post-image-status";
type RuntimeJob = Job & {
  versionTokenBudget?: number;
  leaseToken?: string;
  leaseExpiresAt?: number;
};
export async function ensureJob(store: Store, id: string) {
  const o = await store.order(id);
  assertProcessable(o);
  assertMaterialsSubmitted(o);
  const j: Job = {
    id: uid(),
    orderId: id,
    stage: o.productType === "summary" ? "knowledge" : "parse",
    status: "pending",
    attempts: 0,
    createdAt: now(),
    updatedAt: now(),
    events: [],
  };
  await store.run(
    "INSERT OR IGNORE INTO jobs(id,order_id,version,status,data) VALUES(?,?,?,?,?)",
    j.id,
    id,
    o.materialVersion,
    "pending",
    JSON.stringify(j),
  );
  return (await store.order(id)).job!;
}
export async function resumeWaitingProgramme(
  store: Store,
  programmeId: string,
) {
  const waiting = await store.all<{ id: string }>(
    "SELECT orders.id FROM orders JOIN jobs ON jobs.order_id=orders.id AND jobs.version=orders.material_version WHERE json_extract(orders.data,'$.programmeId')=? AND orders.payment_status IN ('paid','test_paid') AND orders.status IN ('needs_input','failed','paid') AND jobs.status IN ('needs_input','failed','pending') AND json_extract(jobs.data,'$.stage')='knowledge'",
    programmeId,
  );
  if (store.env.BACKGROUND_PROCESSING === "true") {
    for (const row of waiting) await enqueueWork(store, row.id);
    return;
  }
  const attempted = new Set<string>();
  for (let offset = 0; offset < waiting.length; offset += 3) {
    const batch = waiting
      .slice(offset, offset + 3)
      .filter((row) => !attempted.has(row.id));
    for (const row of batch) attempted.add(row.id);
    await Promise.allSettled(batch.map((row) => processOrder(store, row.id)));
  }
}
async function ensureKnowledge(
  store: Store,
  programmeId: string,
  actor: string,
  origin: {
    orderId: string;
    version: number;
    fence: () => Promise<unknown>;
    fetcher?: typeof fetch;
  },
) {
  let programme = await store.programme(programmeId);
  if (isHkuCsProgramme(programme)) {
    programmeId = (await resolveOrderProgramme(store, { programmeId })).id;
    programme = sharedKnowledgeView(await store.programme(programmeId));
  }
  if (isProgrammeUnavailable(programme))
    throw new ApiError(
      422,
      "KNOWLEDGE_UNAVAILABLE",
      programmeUnavailableMessage(),
    );
  if (programme.status === "ready") return programme;
  let run = await store.first<{ status: string; data: string }>(
    "SELECT status,data FROM collections WHERE programme_id=?",
    programmeId,
  );
  if (!run && programme.status === "accepted") {
    const { collectProgramme } = await import("./collection");
    try {
      await collectProgramme(store, programme, actor, fetch, origin);
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.code !== "COLLECTION_ALREADY_STARTED"
      )
        throw error;
    }
  }
  for (
    let attempt = 0;
    attempt < (store.env.BACKGROUND_PROCESSING === "true" ? 1 : 20);
    attempt++
  ) {
    programme = sharedKnowledgeView(await store.programme(programmeId));
    if (isProgrammeUnavailable(programme))
      throw new ApiError(
        422,
        "KNOWLEDGE_UNAVAILABLE",
        programmeUnavailableMessage(),
      );
    if (programme.status === "ready") return programme;
    run = await store.first<{ status: string; data: string }>(
      "SELECT status,data FROM collections WHERE programme_id=?",
      programmeId,
    );
    if (run?.status === "completed" && programme.status === "insufficient")
      throw new ApiError(
        422,
        "KNOWLEDGE_UNAVAILABLE",
        "未找到足以生成该学校及专业面试报告的相关面经，将自动退款。",
      );
    if (!run || run.status !== "running") {
      if (
        store.env.REPORT_FORMAT_VERSION === "4" &&
        run?.status === "completed" &&
        programme.status === "needs_review"
      ) {
        const collectionState = JSON.parse(run.data) as {
          pendingImageNoteIds?: string[];
          readsComplete?: boolean;
        };
        if (collectionState.readsComplete === false)
          throw new ApiError(
            422,
            "KNOWLEDGE_NOT_READY",
            "原帖详情或检索结果未完整读取，保留现有结果供核查，不重复收费采集",
          );
        const pending = collectionState.pendingImageNoteIds;
        if (hasUnreadPostImages(programme) || pending?.length) {
          const { resumeProgrammeImages } = await import("./knowledge-images");
          const recovered = await resumeProgrammeImages(store, programme, {
            fence: origin.fence,
          });
          programme = recovered.programme;
          if (recovered.pending)
            throw new ApiError(
              202,
              "KNOWLEDGE_IMAGES_WAITING",
              "面经图片已保存读取进度，将自动继续补读",
            );
        }
        if ((await store.settings()).providerConfigured)
          return ensureCurrentKnowledge(store, programme, origin.fetcher);
      }
      const issue = knowledgePreparationIssues(
        programme,
        (await store.settings()).providerConfigured,
      )[0];
      if (issue) throw new ApiError(422, issue.code, issue.message);
      throw new ApiError(
        422,
        "KNOWLEDGE_NOT_READY",
        "首次专业资料的归属或覆盖仍不足，等待运营者补充资料或协商退款；不会重复自动采集或伪造历史题",
      );
    }
    if (store.env.BACKGROUND_PROCESSING !== "true")
      await new Promise((resolve) => setTimeout(resolve, 200));
  }
  programme = sharedKnowledgeView(await store.programme(programmeId));
  if (programme.status === "ready") return programme;
  throw new ApiError(
    422,
    "KNOWLEDGE_WAITING",
    "项目首次资料仍在准备，已保留材料解析；资料完成后会自动恢复有限批次的等待订单，也可联系运营者查看进度",
  );
}
export async function processOrder(
  store: Store,
  id: string,
  workLease?: WorkLease,
) {
  const initial = await store.order(id);
  assertProcessable(initial);
  const initialProgramme = await store.programme(initial.programmeId);
  if (isProgrammeUnavailable(initialProgramme)) {
    await refundUnavailableProgrammeOrders(store, initialProgramme);
    return;
  }
  assertMaterialsSubmitted(initial);
  const version = initial.materialVersion;
  let job: RuntimeJob = await ensureJob(store, id);
  if (
    job.status === "done" ||
    job.status === "cancelled" ||
    (job.nextRunAt && job.nextRunAt > Date.now())
  )
    return;
  job = {
    ...job,
    status: "running",
    attempts: job.attempts + 1,
    error: undefined,
    errorCode: undefined,
    nextRunAt: undefined,
    leaseToken: uid(),
    leaseExpiresAt: Date.now() + 10 * 60 * 1000,
  };
  const claim = await store.run(
    `UPDATE jobs SET status='running',data=${usageJobDataSql} WHERE id=? AND (status IN ('pending','failed','needs_input') OR (status='running' AND COALESCE(json_extract(data,'$.leaseExpiresAt'),0)<?)) AND COALESCE(json_extract(data,'$.nextRunAt'),0)<=? AND EXISTS(SELECT 1 FROM orders WHERE orders.id=jobs.order_id AND material_version=jobs.version AND payment_status IN ('paid','test_paid') AND status NOT IN ('refunding','refunded','cancelled') AND COALESCE(json_extract(orders.data,'$.awaitingMaterials'),0)=0)`,
    JSON.stringify(job),
    job.id,
    Date.now(),
    Date.now(),
  );
  if (!claim.meta.changes) return;
  async function saveOwned() {
    const updated = await store.run(
      `UPDATE jobs SET status=?,data=${usageJobDataSql} WHERE id=? AND status='running' AND json_extract(data,'$.leaseToken')=?`,
      job.status,
      JSON.stringify({ ...job, updatedAt: now() }),
      job.id,
      job.leaseToken,
    );
    if (!updated.meta.changes)
      throw new ApiError(
        409,
        "LEASE_LOST",
        "任务已取消或被恢复处理，本次结果不会发布",
      );
  }
  const heartbeat = taskHeartbeat(async () => {
    if (workLease) await assertWorkLease(store, workLease);
    const order = await store.order(id);
    assertProcessable(order);
    assertMaterialsSubmitted(order);
    if (
      order.materialVersion !== version ||
      order.job?.id !== job.id ||
      order.job?.status === "cancelled" ||
      (order.job as RuntimeJob)?.leaseToken !== job.leaseToken
    )
      throw new ApiError(
        409,
        "STALE_INPUT",
        "材料版本已变化或任务已取消，本次结果不会发布",
      );
    const until = Date.now() + 600000;
    const renewed = await store.run(
      "UPDATE jobs SET data=json_set(data,'$.leaseExpiresAt',?) WHERE id=? AND status='running' AND json_extract(data,'$.leaseToken')=? AND json_extract(data,'$.leaseExpiresAt')>?",
      until,
      job.id,
      job.leaseToken,
      Date.now(),
    );
    if (!renewed.meta.changes)
      throw new ApiError(409, "LEASE_LOST", "任务租约已失效");
    job.leaseExpiresAt = until;
    return order;
  });
  const fence = heartbeat.check as () => Promise<Order>;
  async function stage(name: string, detail: string) {
    await fence();
    job.stage = name;
    job.events.push({ stage: name, at: now(), detail });
    await saveOwned();
    await store.run(
      "UPDATE orders SET status='processing' WHERE id=? AND material_version=? AND status NOT IN ('refunding','refunded','cancelled')",
      id,
      version,
    );
  }
  let versionTokenBudget = 60000;
  function providerAccounting(kind: "generate" | "audit") {
    let callId: string | undefined;
    return {
      start: async () => {
        await fence();
        callId = await reserveUsage(
          store,
          job.id,
          id,
          version,
          job.leaseToken!,
          kind,
          versionTokenBudget,
        );
      },
      record: async (amount: number) => {
        if (!callId)
          throw new ApiError(
            500,
            "USAGE_RESERVATION_MISSING",
            "Model call has no reservation",
          );
        await reconcileUsage(store, callId, amount);
      },
    };
  }

  try {
    const summaryOnly = initial.productType === "summary";
    const materials: Material[] = [];
    if (!summaryOnly) {
      await stage("parse", "付款已确认，开始读取私人资料");
      const materialRows = await store.all<{
        id: string;
        object_key: string;
        data: string;
        parsed_text: string | null;
      }>("SELECT * FROM materials WHERE order_id=?", id);
      for (const row of materialRows) {
        await fence();
        const m: StoredMaterial = JSON.parse(row.data);
        if (m.expiredAt)
          throw new ApiError(
            422,
            "MATERIAL_EXPIRED",
            "原材料已按保留期限清理，请删除已过期材料并重新上传后恢复处理",
          );
        let text = row.parsed_text;
        if (!text && (initial.fictional || !m.review)) {
          if (!store.env.BUCKET)
            throw new ApiError(
              503,
              "STORAGE_UNAVAILABLE",
              "私人文件存储未配置",
            );
          const object = await store.env.BUCKET.get(row.object_key);
          if (!object)
            throw new ApiError(
              422,
              "MATERIAL_MISSING",
              "原材料已丢失，请重新上传",
            );
          const bytes = new Uint8Array(await object.arrayBuffer());
          const minimumLength =
            m.kind === "invitation" || m.kind === "extra" ? 1 : 30;
          try {
            if (!initial.fictional && usesBaidu(m.name, store.env)) {
              const result = await parseWithBaidu({
                env: store.env,
                bytes,
                name: m.name,
                sourceKey: row.object_key,
                state: m.documentParse,
                fence,
                fetcher: heartbeat.fetcher(),
                saveState: async (state) => {
                  await fence();
                  m.documentParse = state;
                  const saved = await store.run(
                    "UPDATE materials SET data=? WHERE id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND material_version=? AND status='processing') AND EXISTS(SELECT 1 FROM jobs WHERE id=? AND status='running' AND json_extract(data,'$.leaseToken')=?)",
                    JSON.stringify(m),
                    m.id,
                    id,
                    version,
                    job.id,
                    job.leaseToken,
                  );
                  if (!saved.meta.changes)
                    throw new ApiError(
                      409,
                      "STALE_INPUT",
                      "材料已更新，本次解析结果不会使用",
                    );
                },
              });
              text = result.text;
              m.review = {
                status: "pending",
                source: "parsed",
                emptyPages: result.emptyPages,
                pageCount: result.pageCount,
                warnings: result.emptyPages.length
                  ? [
                      `第 ${result.emptyPages.join("、")} 页未识别出文字，请核对是否空白或有遗漏。`,
                    ]
                  : [],
              };
            } else {
              text = await parseMaterial(
                bytes,
                m.name,
                m.type,
                initial.fictional ? minimumLength : 1,
              );
            }
          } catch (error) {
            if (
              initial.fictional ||
              !(error instanceof ApiError) ||
              !reviewableParseError(error.code) ||
              error.code === "DOCUMENT_PARSE_WAITING"
            )
              throw error;
            text = "";
            m.review = {
              status: "pending",
              warnings: [error.message],
              errorCode: error.code,
              source: "parsed",
            };
          }
          await fence();
          m.parsed = Boolean(text);
          await store.run(
            "UPDATE materials SET parsed_text=?,data=? WHERE id=?",
            text,
            JSON.stringify(m),
            m.id,
          );
        }
        if (!initial.fictional && !m.review) {
          m.review = { status: "pending", warnings: [], source: "parsed" };
          await fence();
          await store.run(
            "UPDATE materials SET data=? WHERE id=?",
            JSON.stringify(m),
            m.id,
          );
        }
        const modelMaterial = { ...m, text: text || "" };
        delete modelMaterial.documentParse;
        materials.push(modelMaterial);
      }
      if (
        !initial.fictional &&
        materials.some((m) => m.review?.status !== "confirmed")
      ) {
        await stage("review", "材料解析结果已准备，请学生核对、补充或替换正文");
        throw new ApiError(
          422,
          "MATERIAL_REVIEW_REQUIRED",
          "请核对每份材料的解析正文，确认后继续准备报告",
        );
      }
      if (
        !materials.some((m) => m.kind === "ps") ||
        !materials.some((m) => m.kind === "cv")
      )
        throw new ApiError(
          422,
          "CORE_MATERIALS_REQUIRED",
          "请补交PS和CV后恢复；不会静默降级为通用报告",
        );
    }
    await stage("knowledge", "读取已入库专业历史资料；不自动重复采集");
    let programme = await ensureKnowledge(
      store,
      initial.programmeId,
      initial.userId,
      { orderId: id, version, fence, fetcher: heartbeat.fetcher() },
    );
    if (
      programme.status !== "ready" ||
      !programme.sources?.length ||
      !programme.questions?.length
    )
      throw new ApiError(
        422,
        "KNOWLEDGE_NOT_READY",
        "该专业资料尚未达到交付条件，请联系运营者完善或申请退款",
      );
    if (!initial.fictional && store.env.REPORT_FORMAT_VERSION === "4")
      programme = await ensureCurrentKnowledge(
        store,
        programme,
        heartbeat.fetcher(),
      );
    if (isProgrammeUnavailable(programme))
      throw new ApiError(
        422,
        "KNOWLEDGE_UNAVAILABLE",
        programmeUnavailableMessage(),
      );
    if (programme.formatVersion === 4)
      versionTokenBudget = Math.max(
        orderTokenBudget(store),
        job.versionTokenBudget ?? 0,
        Math.min(2000000, knowledgeQuestions(programme).length * 5000 + 60000),
      );
    job.versionTokenBudget = versionTokenBudget;
    await saveOwned();
    await fence();
    const collection = await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      programme.id,
    );
    const origin = collection ? JSON.parse(collection.data) : {};
    const cacheHit =
      origin.orderId === id && origin.inputVersion === version ? 0 : 1;
    await store.run(
      "INSERT OR IGNORE INTO knowledge_usage(order_id,input_version,programme_id,knowledge_version,cache_hit,created_at) VALUES(?,?,?,?,?,?)",
      id,
      version,
      programme.id,
      programme.version,
      cacheHit,
      now(),
    );
    await stage(
      "generate",
      summaryOnly
        ? "整理项目历史面经汇总与来源快照"
        : initial.fictional
          ? "生成明确标注的虚构样例"
          : "根据私人材料与历史资料生成双语报告",
    );
    let report: Report;
    if (summaryOnly) {
      report = makeProgrammeSummary(programme, version);
    } else if (initial.fictional) {
      if (materials.some((m) => !m.name.startsWith("虚构学生-")))
        throw new ApiError(
          409,
          "FICTIONAL_MATERIAL_MISMATCH",
          "真实上传不能使用虚构样例生成",
        );
      report = makeSampleReport(programme, materials, version);
    } else {
      const accounting = providerAccounting("generate");
      const result = await generateReport(
        store,
        programme,
        materials,
        version,
        "",
        accounting.record,
        accounting.start,
        {
          accountingFactory: () => providerAccounting("generate"),
          checkpointPrefix: `report-generation/${id}/${version}`,
          fence,
          fetcher: heartbeat.fetcher(),
        },
      );
      report = result.report;
    }
    report = attachWrittenExam(report, programme);
    await stage(
      "check",
      summaryOnly
        ? "检查项目面经题目与来源对应关系"
        : "检查结构、来源、原文事实和双语关键数字",
    );
    let checks = summaryOnly
      ? report.checks
      : checkReport(
          report,
          programme.id,
          materials,
          report.formatVersion === 4
            ? knowledgeQuestions(programme)
            : undefined,
        );
    if (!summaryOnly && !initial.fictional && checks.every((c) => c.passed)) {
      const auditAccounting = providerAccounting("audit");
      const audit = await auditReport(
        store,
        report,
        programme,
        materials,
        heartbeat.fetcher(),
        auditAccounting.record,
        auditAccounting.start,
        {
          checkpointPrefix: `report-generation/${id}/${version}`,
          fence,
          accountingFactory: () => providerAccounting("audit"),
        },
      );
      checks.push({
        name: "模型辅助事实检查",
        passed: audit.passed,
        detail: audit.detail,
      });
    }
    if (!summaryOnly && checks.some((c) => !c.passed) && !initial.fictional) {
      const issueIds = new Set(
        checks
          .filter((check) => !check.passed)
          .flatMap((check) => check.detail.split(/[^\w-]+/)),
      );
      const repairQuestionIds = report.core
        .map((question) => question.id)
        .filter((questionId) => issueIds.has(questionId));
      await invalidateGenerationCheckpoints(
        store.env,
        id,
        version,
        repairQuestionIds.length ? repairQuestionIds : undefined,
      );
      if (
        (await usageTotals(store, id, version)).committed >
        versionTokenBudget - 30000
      )
        throw new ApiError(
          422,
          "TOKEN_BUDGET",
          "生成已达到本次预算，请联系运营者检查",
        );
      const correctionAccounting = providerAccounting("generate");
      const correction = await generateReport(
        store,
        programme,
        materials,
        version,
        JSON.stringify(checks.filter((c) => !c.passed)),
        correctionAccounting.record,
        correctionAccounting.start,
        {
          accountingFactory: () => providerAccounting("generate"),
          repairQuestionIds: repairQuestionIds.length
            ? repairQuestionIds
            : undefined,
          checkpointPrefix: `report-generation/${id}/${version}`,
          fence,
          fetcher: heartbeat.fetcher(),
        },
      );
      report = correction.report;
      checks = checkReport(
        report,
        programme.id,
        materials,
        report.formatVersion === 4 ? knowledgeQuestions(programme) : undefined,
      );
      if (checks.every((c) => c.passed)) {
        const correctedAuditAccounting = providerAccounting("audit");
        const audit = await auditReport(
          store,
          report,
          programme,
          materials,
          heartbeat.fetcher(),
          correctedAuditAccounting.record,
          correctedAuditAccounting.start,
          {
            checkpointPrefix: `report-generation/${id}/${version}`,
            fence,
            accountingFactory: () => providerAccounting("audit"),
          },
        );
        checks.push({
          name: "模型辅助事实检查",
          passed: audit.passed,
          detail: audit.detail,
        });
      }
    }
    if ((await usageTotals(store, id, version)).committed > versionTokenBudget)
      throw new ApiError(
        422,
        "TOKEN_BUDGET",
        "生成达到预算上限，未发布，请联系运营者",
      );
    report.checks = checks;
    if (checks.some((c) => !c.passed)) {
      await invalidateGenerationCheckpoints(store.env, id, version);
      throw new ApiError(
        422,
        "QUALITY_CHECK_FAILED",
        "系统检查未通过：" +
          checks
            .filter((c) => !c.passed)
            .map((c) => c.name)
            .join("、") +
          "。请联系运营者或补充材料",
      );
    }
    await stage("export", "网页与下载文件使用同一份已检查报告");
    const current = await fence();
    if (!canPublish(current, version, true))
      throw new ApiError(409, "PUBLICATION_BLOCKED", "当前订单状态不允许发布");
    // D1 batch is transactional. The publication predicate is rechecked by SQL, after all provider work.
    const workPredicate = workLease
      ? " AND EXISTS(SELECT 1 FROM work_queue WHERE order_id=orders.id AND input_version=orders.material_version AND status='running' AND lease_token=? AND lease_until>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER))"
      : "";
    const workParams = workLease ? [workLease.token] : [];
    const predicate =
      "id=? AND material_version=? AND payment_status IN ('paid','test_paid') AND status NOT IN ('refunding','refunded','cancelled') AND COALESCE(json_extract(orders.data,'$.awaitingMaterials'),0)=0 AND EXISTS(SELECT 1 FROM jobs WHERE jobs.id=? AND jobs.status='running' AND json_extract(jobs.data,'$.leaseToken')=?) AND (SELECT COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) FROM usage_calls WHERE order_id=orders.id AND version=orders.material_version)<=" +
      versionTokenBudget +
      " AND EXISTS(SELECT 1 FROM programmes WHERE programmes.id=json_extract(orders.data,'$.programmeId') AND json_extract(programmes.data,'$.status')!='unavailable' AND json_extract(programmes.data,'$.unavailability') IS NULL)" +
      " AND (SELECT COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) FROM usage_calls WHERE order_id=orders.id)<=? AND EXISTS(SELECT 1 FROM jobs WHERE jobs.id=? AND COALESCE(json_extract(jobs.data,'$.leaseExpiresAt'),0)>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER))" +
      workPredicate;
    const completedJob = {
      ...job,
      status: "done",
      stage: "done",
      updatedAt: now(),
      events: [
        ...job.events,
        { stage: "done", at: now(), detail: "系统检查通过，已自动交付" },
      ],
    };
    const results = await store.db.batch([
      store.db
        .prepare(
          `INSERT OR IGNORE INTO reports(id,order_id,version,data) SELECT ?,?,?,? FROM orders WHERE ${predicate}`,
        )
        .bind(
          report.id,
          id,
          version,
          JSON.stringify(report),
          id,
          version,
          job.id,
          job.leaseToken,
          Math.max(orderTokenBudget(store), versionTokenBudget),
          job.id,
          ...workParams,
        ),
      store.db
        .prepare(
          `UPDATE orders SET status='delivered',data=json_set(data,'$.updatedAt',?) WHERE ${predicate} AND EXISTS(SELECT 1 FROM reports WHERE order_id=? AND version=?)`,
        )
        .bind(
          now(),
          id,
          version,
          job.id,
          job.leaseToken,
          Math.max(orderTokenBudget(store), versionTokenBudget),
          job.id,
          ...workParams,
          id,
          version,
        ),
      store.db
        .prepare(
          `UPDATE jobs SET status='done',data=${usageJobDataSql} WHERE id=? AND status='running' AND json_extract(data,'$.leaseToken')=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND material_version=? AND status='delivered' AND EXISTS(SELECT 1 FROM reports WHERE order_id=orders.id AND version=orders.material_version))`,
        )
        .bind(
          JSON.stringify(completedJob),
          job.id,
          job.leaseToken,
          id,
          version,
        ),
    ]);
    if (!results[1].meta.changes || !results[2].meta.changes)
      throw new ApiError(
        409,
        "PUBLICATION_BLOCKED",
        "退款、取消或材料更新阻止了过期报告发布",
      );
  } catch (error) {
    const e =
      error instanceof ApiError
        ? error
        : new ApiError(500, "PROCESS_FAILED", "处理失败，请重试或联系运营者");
    const currentProgramme = await store.programme(initial.programmeId);
    if (isProgrammeUnavailable(currentProgramme)) {
      await refundUnavailableProgrammeOrders(store, currentProgramme);
      return;
    }
    if (
      e.code === "DOCUMENT_PARSE_WAITING" ||
      e.code === "KNOWLEDGE_IMAGES_WAITING" ||
      (store.env.BACKGROUND_PROCESSING === "true" &&
        e.code === "KNOWLEDGE_WAITING")
    ) {
      job.status = "pending";
      job.attempts = Math.max(0, job.attempts - 1);
      job.error = undefined;
      job.errorCode = e.code;
      job.nextRunAt =
        Date.now() + (e.code === "KNOWLEDGE_WAITING" ? 15000 : 7000);
      try {
        await fence();
        await saveOwned();
      } catch {
        return;
      }
      return;
    }
    // Legacy synchronous waiting keeps its existing presentation, but no generation was attempted.
    if (e.code === "KNOWLEDGE_WAITING")
      job.attempts = Math.max(0, job.attempts - 1);
    if (
      [
        "MATERIAL_REVIEW_REQUIRED",
        "KNOWLEDGE_READ_INCOMPLETE",
        "KNOWLEDGE_SERVICE_UNCONFIGURED",
        "KNOWLEDGE_IMAGE_SOURCE_MISSING",
        "KNOWLEDGE_IMAGE_SOURCE_CHANGED",
      ].includes(e.code)
    )
      job.attempts = Math.max(0, job.attempts - 1);
    job.error = e.message;
    job.errorCode = e.code;
    job.status = e.status === 422 ? "needs_input" : "failed";
    job.events.push({ stage: job.stage, at: now(), detail: e.message });
    const live = await store.order(id).catch(() => null);
    if (!live) return;
    if (
      ["refunding", "refunded", "cancelled"].includes(live.status) ||
      live.materialVersion !== version ||
      live.job?.status === "cancelled"
    ) {
      job.status = "cancelled";
    }
    if (e.code === "KNOWLEDGE_UNAVAILABLE" && job.status !== "cancelled") {
      if (await refundUnavailableKnowledge(store, live, job, version)) return;
    }
    try {
      await saveOwned();
    } catch {
      return;
    }
    await store.run(
      "UPDATE orders SET status=? WHERE id=? AND material_version=? AND status NOT IN ('refunding','refunded','cancelled')",
      job.status === "cancelled"
        ? "cancelled"
        : job.status === "needs_input"
          ? "needs_input"
          : "failed",
      id,
      version,
    );
    if (
      store.env.BACKGROUND_PROCESSING !== "true" &&
      e.code === "KNOWLEDGE_WAITING" &&
      (await store.programme(initial.programmeId)).status === "ready"
    )
      await processOrder(store, id);
  } finally {
    await heartbeat.stop();
  }
}
