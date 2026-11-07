import { ApiError } from "./core";
import { now, uid } from "./store";
import type { Programme, Report } from "./types";
import { isWrittenQuestion, programmeWrittenExam } from "./written-exam";
import { assertDeliveryKnowledge, documentPrefix } from "./document-format";
export function assertSummaryKnowledge(p: Programme): void {
  const sources = p.sources ?? [],
    questions = p.questions ?? [],
    ids = new Set(sources.map((s) => s.id));
  if (
    !p.summary.trim() ||
    !sources.length ||
    !questions.length ||
    sources.some(
      (s) => !s.title.trim() || !s.excerpt.trim() || !/^https:\/\//.test(s.url),
    ) ||
    questions.some(
      (q) =>
        !q.zh.trim() ||
        !q.en.trim() ||
        !q.theme.trim() ||
        !q.sourceIds.length ||
        q.sourceIds.some((id) => !ids.has(id)),
    )
  )
    throw new ApiError(
      422,
      "SUMMARY_KNOWLEDGE_INVALID",
      "项目来源或题目需要核验",
    );
  if (p.formatVersion === 4) assertDeliveryKnowledge(p);
}
export function makeProgrammeSummary(p: Programme, version: number): Report {
  assertSummaryKnowledge(p);
  if (p.formatVersion !== 4) return makeLegacySummary(p, version);
  return {
    formatVersion: 4,
    documentPrefix: documentPrefix(p),
    programmeLabel: p.school + " " + p.name,
    id: uid(),
    version,
    productType: "summary",
    summaryQuestions: structuredClone(
      (p.questions ?? []).filter((q) => !isWrittenQuestion(q)),
    ),
    writtenExam: programmeWrittenExam(p),
    interviewFlow: structuredClone(p.interviewFlow!),
    title: documentPrefix(p) + "面试总结",
    programmeId: p.id,
    fictional: false,
    createdAt: now(),
    knowledgeVersion: p.version,
    summary: "",
    overview: "",
    priorities: [],
    themes: [],
    positioning: "",
    strengths: [],
    core: [],
    extensions: [],
    plan: [],
    facts: [],
    gaps: [],
    sources: structuredClone(p.sources ?? []),
    checks: [
      {
        name: "项目面经来源检查",
        passed: true,
        detail: "题目、笔试结论及简洁流程均关联已核验快照",
      },
    ],
    model: "programme-knowledge-snapshot-v4",
  };
}

function makeLegacySummary(programme: Programme, version: number): Report {
  assertSummaryKnowledge(programme);
  const sources = structuredClone(programme.sources ?? []);
  const questions = structuredClone(programme.questions ?? []);
  const writtenExam = programmeWrittenExam(programme);
  return {
    id: uid(),
    version,
    productType: "summary",
    summaryQuestions: questions.filter((q) => !isWrittenQuestion(q)),
    writtenExam,
    title: `${programme.school} · ${programme.name} · 面经汇总`,
    programmeId: programme.id,
    fictional: false,
    createdAt: now(),
    knowledgeVersion: programme.version,
    summary: `汇总 ${sources.length} 条历史来源、${questions.length} 道历史题目。资料更新于 ${programme.updatedAt.slice(0, 10)}。`,
    overview: programme.summary,
    priorities: [],
    themes: [],
    positioning: "",
    strengths: [],
    core: [],
    extensions: [],
    plan: [],
    facts: [],
    gaps: [
      "本汇总依据已入库历史面经整理；历史题目与场次安排不代表本次面试。",
      "本服务提供项目面经汇总，不含个人材料分析、定制回答或个人准备计划。",
    ],
    sources,
    checks: [
      {
        name: "项目面经来源检查",
        passed: true,
        detail: "所有历史题目均关联本项目已保存来源；汇总不包含个人事实。",
      },
    ],
    model: "programme-knowledge-snapshot-v1",
  };
}
