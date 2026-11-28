import type { Material, KnowledgeQuestion, Report } from "./types";
import { checkCurrentReport } from "./document-format";
import {
  reportSchema,
  currentReportSchema,
  schemaIssuePaths,
} from "./report-schema";
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function assertProcessable(order: {
  paymentStatus: string;
  status: string;
}) {
  if (!["paid", "test_paid"].includes(order.paymentStatus))
    throw new ApiError(409, "PAYMENT_REQUIRED", "请先完成服务端确认的付款");
  if (["refunding", "refunded", "cancelled"].includes(order.status))
    throw new ApiError(409, "PROCESSING_STOPPED", "退款或取消已停止处理");
}
export function assertMaterialsSubmitted(order: {
  awaitingMaterials?: boolean;
}) {
  if (order.awaitingMaterials)
    throw new ApiError(
      409,
      "MATERIALS_AWAITING_SUBMISSION",
      "请补齐并确认提交材料后继续准备",
    );
}
export function canPublish(
  order: {
    paymentStatus: string;
    status: string;
    materialVersion: number;
    awaitingMaterials?: boolean;
  },
  version: number,
  checked: boolean,
) {
  try {
    assertProcessable(order);
    assertMaterialsSubmitted(order);
    return checked && order.materialVersion === version;
  } catch {
    return false;
  }
}
const numbers = (s: string) =>
  [...s.matchAll(/\d+(?:\.\d+)?%?/g)]
    .map((m) => m[0])
    .sort()
    .join(",");
export function checkReport(
  input: unknown,
  programmeId: string,
  materials: Material[],
  expectedQuestions?: KnowledgeQuestion[],
) {
  const current =
    !!input &&
    typeof input === "object" &&
    "formatVersion" in input &&
    input.formatVersion === 4;
  const parsed = (current ? currentReportSchema : reportSchema).safeParse(
    input,
  );
  if (!parsed.success)
    return [
      {
        name: "报告运行时结构",
        passed: false,
        detail: "报告字段缺失或类型无效：" + schemaIssuePaths(parsed.error),
      },
    ];
  const r = parsed.data;
  if (r.formatVersion === 4)
    return checkCurrentReport(
      r as Report,
      programmeId,
      materials,
      expectedQuestions,
    );
  const core = Array.isArray(r.core) ? r.core : [],
    ext = Array.isArray(r.extensions) ? r.extensions : [],
    sources = Array.isArray(r.sources) ? r.sources : [],
    facts = Array.isArray(r.facts) ? r.facts : [];
  const ids = new Set(sources.map((s) => s.id)),
    fids = new Set(facts.map((f) => f.id));
  const check = (name: string, passed: boolean, detail: string) => ({
    name,
    passed,
    detail,
  });
  return [
    check(
      "面试流程情况",
      !!r.interviewFlow,
      "独立说明面试环节、学生准备方式和场次变化；未知安排须明确标记",
    ),
    check(
      "面试流程依据",
      !!r.interviewFlow &&
        r.interviewFlow.steps.every(
          (step) =>
            step.sourceIds.every((id) => ids.has(id)) &&
            step.materialIds.every((id) =>
              materials.some(
                (m) => m.id === id && m.kind === "invitation" && !m.expiredAt,
              ),
            ) &&
            (step.basis !== "history" || step.sourceIds.length > 0) &&
            (step.basis !== "invitation" || step.materialIds.length > 0) &&
            (step.basis !== "unknown" ||
              (step.sourceIds.length === 0 && step.materialIds.length === 0)),
        ),
      "历史环节引用已入库帖子；邀请确认引用实际邀请材料；未确认环节不得伪装为已确认",
    ),
    check(
      "报告结构",
      !!r.interviewFlow &&
        !!r.overview &&
        !!r.positioning &&
        !!r.priorities?.length &&
        !!r.themes?.length &&
        !!r.strengths?.length &&
        !!r.plan?.length,
      "面试流程、面经概览、个人定位、核心问答、扩展追问、练习计划均须完整",
    ),
    check(
      "目标项目",
      r.programmeId === programmeId,
      "报告固定目标专业与资料版本",
    ),
    check(
      "笔试来源",
      !r.writtenExam ||
        (r.writtenExam.evidence.every((e) => ids.has(e.sourceId)) &&
          r.writtenExam.questions.every((q) =>
            q.sourceIds.every((id) => ids.has(id)),
          )),
      "笔试判断与全部历史题目必须引用报告中的有效来源",
    ),
    check(
      "完整问答数量",
      core.length >= 8 &&
        core.length <= 12 &&
        ext.length >= 12 &&
        ext.length <= 20,
      "核心8–12题；扩展12–20题",
    ),
    check(
      "有效来源",
      sources.length > 0 &&
        [...core, ...ext].every(
          (q) =>
            Array.isArray(q.sourceIds) &&
            q.sourceIds.every((id) => ids.has(id)),
        ) &&
        core
          .filter((q) => q.type === "history")
          .every((q) => q.sourceIds.length > 0),
      "历史题须有关联来源，其余题不得引用未知来源",
    ),
    check(
      "个人事实依据",
      facts.length >= 2 &&
        facts.every(
          (f) =>
            !!f.quote &&
            materials.some(
              (m) => m.id === f.materialId && m.text?.includes(f.quote),
            ),
        ) &&
        core.every(
          (q) =>
            Array.isArray(q.evidence) &&
            q.evidence.length > 0 &&
            q.evidence.every((id) => fids.has(id)),
        ),
      "每条个人事实必须对应材料原文精确短引；核心题关联事实ID",
    ),
    check(
      "双语与关键数字",
      core.every(
        (q) =>
          !!q.zh &&
          !!q.en &&
          !!q.english &&
          !!q.chinese &&
          q.logic?.length > 0 &&
          q.tips?.length > 0 &&
          numbers(q.english) === numbers(q.chinese),
      ) && ext.every((q) => !!q.zh && !!q.en && q.outline?.length > 0),
      "核心回答中英文齐全，关键数字一致",
    ),
  ];
}
export function escapeHtml(s: unknown) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
