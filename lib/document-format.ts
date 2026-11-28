import type {
  Programme,
  Report,
  QuestionCard,
  KnowledgeQuestion,
} from "./types";
import { ApiError } from "./core";
import { buildCollectionKeyword } from "./collection-keyword";
import { programmeWrittenExam, isWrittenQuestion } from "./written-exam";
import { hasUnreadPostImages } from "./post-image-status";

export const FORMAT_VERSION = 4 as const;
export function answerUsesPoints(
  answer: QuestionCard,
): answer is QuestionCard & { points: { zh: string; en: string }[] } {
  return (
    ["discussion", "debate"].includes(answer.answerMode ?? "") &&
    !!answer.points?.length
  );
}
export const gapText =
  /待确认|待核实|待补充|信息不足|资料不全|尚未确认|尚未获取|占位/;
export function documentPrefix(p: Programme) {
  return buildCollectionKeyword(p).replace(/面经$/, "");
}
export function documentFilename(r: Report, extension: "pdf" | "docx" = "pdf") {
  if (!r.documentPrefix || !/^[A-Za-z0-9().&+_-]+$/.test(r.documentPrefix))
    throw new ApiError(
      422,
      "DOCUMENT_ABBREVIATION_REQUIRED",
      "请先核对学校与专业英文缩写",
    );
  return (
    r.documentPrefix +
    (r.productType === "summary" ? "面试总结" : "面试准备") +
    "." +
    extension
  );
}
export function knowledgeQuestions(p: Programme): KnowledgeQuestion[] {
  const oral = (p.questions ?? []).filter((q) => !isWrittenQuestion(q));
  const exam = programmeWrittenExam(p);
  return [
    ...oral,
    ...exam.questions.map((q) => ({
      id: q.id,
      zh: q.text,
      en:
        (p.questions ?? []).find(
          (known) =>
            isWrittenQuestion(known) &&
            (known.id === q.id || known.zh === q.text),
        )?.en ?? q.text,
      title: q.text.split(/\n|[？?]/)[0].slice(0, 40),
      theme:
        (p.questions ?? []).find((k) => isWrittenQuestion(k) && k.zh === q.text)
          ?.theme ?? "笔试题目",
      mode: "written" as const,
      answerMode: "written" as const,
      sourceIds: q.sourceIds,
      intent: "完成题目要求的推导或实现",
    })),
  ];
}
export function assertDeliveryKnowledge(p: Programme) {
  if (hasUnreadPostImages(p))
    throw new ApiError(
      422,
      "KNOWLEDGE_READ_INCOMPLETE",
      "面经图片尚未完整读取，不能交付资料",
    );
  const exam = programmeWrittenExam(p);
  if (
    !["present", "absent"].includes(exam.status) ||
    (!exam.evidence.length && !exam.confirmation)
  )
    throw new ApiError(
      422,
      "WRITTEN_EXAM_REVIEW_REQUIRED",
      "笔试结论需要核验后才能交付",
    );
  if (
    exam.status === "present" &&
    (!exam.questions.length ||
      exam.questions.some((q) => q.completeness === "partial"))
  )
    throw new ApiError(
      422,
      "WRITTEN_QUESTIONS_REVIEW_REQUIRED",
      "笔试题目需要完成核验后才能交付",
    );
  const flow = p.interviewFlow;
  if (
    !flow ||
    !flow.overview.trim() ||
    !flow.steps.length ||
    flow.steps.some((s) => s.basis === "unknown") ||
    gapText.test(
      [
        flow.overview,
        ...flow.steps.map((s) => s.title + s.description),
        ...flow.variations,
      ].join("\n"),
    )
  )
    throw new ApiError(
      422,
      "INTERVIEW_FLOW_REVIEW_REQUIRED",
      "面试流程需要核验后才能交付",
    );
  // The print template uses fixed A4 metrics; reserve room for the heading and status.
  const units = (s: string) =>
    [...s].reduce((n, c) => n + (/[\x00-\x7f]/.test(c) ? 0.55 : 1), 0);
  const lines = [
    flow.overview,
    ...flow.steps.flatMap((s) => [s.title, s.description]),
    ...flow.variations,
  ].reduce((n, s) => n + Math.ceil(units(s) / 45), 0);
  if (flow.steps.length > 7 || lines + flow.steps.length * 1.2 > 31)
    throw new ApiError(
      422,
      "INTERVIEW_FLOW_TOO_LONG",
      "请将面试流程概括到一页以内",
    );
}
export function questionGroups(r: Report) {
  const questions: (KnowledgeQuestion | QuestionCard)[] =
    r.productType === "summary"
      ? [
          ...(r.summaryQuestions ?? []).filter((q) => !isWrittenQuestion(q)),
          ...(r.writtenExam?.status === "present"
            ? r.writtenExam.questions.map((q) => ({
                id: q.id,
                zh: q.text,
                en: "",
                title: (r.summaryQuestions ?? []).find(
                  (k) => isWrittenQuestion(k) && k.zh === q.text,
                )?.title,
                theme:
                  (r.summaryQuestions ?? []).find(
                    (k) => isWrittenQuestion(k) && k.zh === q.text,
                  )?.theme || "笔试题目",
                mode: "written" as const,
                sourceIds: q.sourceIds,
                intent: "",
              }))
            : []),
        ]
      : r.core;
  const groups: {
    id: string;
    title: string;
    phase: "oral" | "written";
    questions: typeof questions;
  }[] = [];
  for (const q of questions) {
    const phase =
      ("phase" in q ? q.phase : "mode" in q ? q.mode : "oral") === "written"
        ? "written"
        : "oral";
    const title =
      ("category" in q ? q.category : "theme" in q ? q.theme : undefined) ||
      (phase === "written" ? "笔试题目" : "面试题目");
    let group = groups.find((g) => g.title === title && g.phase === phase);
    if (!group) {
      group = { id: "category-" + groups.length, title, phase, questions: [] };
      groups.push(group);
    }
    group.questions.push(q);
  }
  return groups.sort(
    (a, b) => Number(b.phase === "written") - Number(a.phase === "written"),
  );
}
export function checkCurrentReport(
  r: Report,
  pId: string,
  materials: import("./types").Material[],
  expected?: KnowledgeQuestion[],
) {
  const ids = new Set(r.sources.map((s) => s.id)),
    facts = new Map(r.facts.map((f) => [f.id, f]));
  const check = (name: string, passed: boolean, detail: string) => ({
    name,
    passed,
    detail,
  });
  const expectedIds = expected?.map((q) => q.id);
  const actual = r.core.map((q) => q.knowledgeQuestionId);
  return [
    check("目标项目", r.programmeId === pId, "固定项目与知识快照"),
    check(
      "全题覆盖",
      r.core.length > 0 &&
        new Set(actual).size === actual.length &&
        (!expectedIds ||
          (expectedIds.length === actual.length &&
            expectedIds.every((id) => actual.includes(id)))),
      "底稿全部题目逐题覆盖，不截取核心题",
    ),
    check(
      "笔试结论",
      !!r.writtenExam && ["present", "absent"].includes(r.writtenExam.status),
      "只有有笔试/无笔试两种交付结果",
    ),
    check(
      "面试流程",
      !!r.interviewFlow &&
        r.interviewFlow.steps.every(
          (s) =>
            s.basis !== "unknown" &&
            s.sourceIds.every((id) => ids.has(id)) &&
            (s.basis !== "history" || s.sourceIds.length > 0) &&
            (s.basis !== "invitation" ||
              s.materialIds.some((id) =>
                materials.some(
                  (m) => m.id === id && m.kind === "invitation" && !m.expiredAt,
                ),
              )),
        ),
      "仅使用已核实流程",
    ),
    check(
      "逐题回答",
      r.core.every(
        (q) =>
          !!q.category &&
          !!q.answerMode &&
          !!q.english.trim() &&
          !!q.chinese.trim() &&
          (!["discussion", "debate"].includes(q.answerMode) ||
            !!q.points?.length),
      ),
      "按题目任务提供完整双语回答或讨论要点",
    ),
    check(
      "双语关键数字",
      r.core.every((q) => {
        return numericClaims(q.english) === numericClaims(q.chinese);
      }),
      "两种语言的数字保持一致",
    ),
    check(
      "事实与来源",
      r.facts.every((f) =>
        materials.some(
          (m) => m.id === f.materialId && m.text?.includes(f.quote),
        ),
      ) &&
        r.core.every(
          (q) =>
            q.sourceIds.length > 0 &&
            q.sourceIds.every((id) => ids.has(id)) &&
            q.evidence.every((id) => facts.has(id)) &&
            (q.answerMode !== "personal" || q.evidence.length > 0),
        ),
      "个人回答引用原文事实；知识题不强制套经历",
    ),
    check(
      "学生正文",
      !gapText.test(
        [
          r.interviewFlow?.overview,
          ...(r.interviewFlow?.steps.map((s) => s.description) ?? []),
          ...r.core.flatMap((q) => [q.zh, q.en, q.english, q.chinese]),
        ].join("\n"),
      ),
      "缺口与内部审查记录不进入交付正文",
    ),
  ];
}
import { numericClaims } from "./bilingual-numbers";
