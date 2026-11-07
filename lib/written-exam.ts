import { ApiError } from "./core";
import type {
  KnowledgeQuestion,
  Programme,
  Report,
  WrittenExam,
} from "./types";
import { writtenExamSchema } from "./report-schema";

const written = /笔试|written\s*(?:test|exam)|coding\s*test/i;
const oral =
  /^(?:[#*\s\d.、）)]*)(?:(?:然后|之后|随后|接着)\s*)?(?:面试|口试|interview|oral)/i;
const negative =
  /(?:没(?:有)?|无|不(?:需要|用|设|含)|取消)\s*笔试|no\s+written\s*(?:test|exam)/i;
const uncertain =
  /(?:有没有|是否有|有无|会不会有|可能有|不确定|不知道|求.*)(?:.*笔试)|笔试.*(?:待定|未确认|不确定)|(?:没找到|没搜到|暂无|没有|缺少).*笔试(?:题|资料|记录)/i;
export function isWrittenQuestion(q: KnowledgeQuestion): boolean {
  return q.mode === "written" || (q.mode !== "oral" && written.test(q.theme));
}
export function extractWrittenExam(
  records: { sourceId: string; text: string; imageIndex?: number }[],
): WrittenExam {
  const result: WrittenExam = {
    status: "unknown",
    evidence: [],
    questions: [],
  };
  const contexts = new Map<string, boolean>();
  const add = (text: string, sourceId: string, imageIndex?: number) => {
    const value = text
      .replace(/^\s*(?:[-*•]|(?:\d+|[一二三四五六七八九十]+)[.、）)])\s*/, "")
      .replace(/^[。；;:：\s]+|[。；;\s]+$/g, "")
      .trim();
    if (
      !value ||
      /^(?:\d+\s*分钟|\d+\s*道|时长|时间|题型|共\d|选择题\d|编程题\d+道)/.test(
        value,
      )
    )
      return;
    const existing = result.questions.find((q) => q.text === value);
    if (existing) {
      if (!existing.sourceIds.includes(sourceId))
        existing.sourceIds.push(sourceId);
      if (
        imageIndex !== undefined &&
        !existing.locations?.some(
          (l) => l.sourceId === sourceId && l.imageIndex === imageIndex,
        )
      )
        (existing.locations ??= []).push({ sourceId, imageIndex });
      return;
    }
    result.questions.push({
      id: "written-" + (result.questions.length + 1),
      text: value,
      sourceIds: [sourceId],
      ...(imageIndex !== undefined
        ? { locations: [{ sourceId, imageIndex }] }
        : {}),
      completeness:
        /记不清|忘|大概|考点|题型|涉及|只有|范围|概率|微积分|mAP/i.test(
          value,
        ) && !/[求算写证给]|如何|how|calculate/i.test(value)
          ? "partial"
          : /记不清|忘|大概/.test(value)
            ? "partial"
            : "recall",
    });
  };
  for (const record of records) {
    let inWritten = contexts.get(record.sourceId) ?? false;
    let block: string[] = [];
    const flush = () => {
      if (block.length)
        add(block.join("\n"), record.sourceId, record.imageIndex);
      block = [];
    };
    for (const raw of record.text.split(/\r?\n|(?<=[。！？])/)) {
      const line = raw.trim();
      if (!line) continue;
      if (oral.test(line) && !written.test(line)) {
        flush();
        inWritten = false;
        continue;
      }
      if (written.test(line)) {
        flush();
        if (uncertain.test(line)) {
          inWritten = false;
          continue;
        }
        const absent = negative.test(line);
        result.evidence.push({
          sourceId: record.sourceId,
          quote: line,
          finding: absent ? "absent" : "present",
          ...(record.imageIndex !== undefined
            ? { imageIndex: record.imageIndex }
            : {}),
        });
        inWritten = !absent;
        if (absent) continue;
        const content = line
          .replace(
            /^.*?(?:笔试|written\s*(?:test|exam)|coding\s*test)(?:部分|题目|内容|环节)?\s*(?:\d+\s*分钟)?\s*[:：]?\s*/i,
            "",
          )
          .trim();
        if (content && !/^(?:有|是|共|没有|\d+\s*(?:分钟|道))/.test(content))
          add(content, record.sourceId, record.imageIndex);
      } else if (inWritten) {
        if (/^\s*(?:\d+|[一二三四五六七八九十]+)[.、）)]/.test(line)) {
          flush();
          block.push(line);
        } else if (block.length) block.push(raw.trimEnd());
        else add(line, record.sourceId, record.imageIndex);
      }
    }
    flush();
    contexts.set(record.sourceId, inWritten);
  }
  const present = result.evidence.some((e) => e.finding === "present");
  const absent = result.evidence.some((e) => e.finding === "absent");
  result.status =
    present && absent
      ? "conflicting"
      : present
        ? "present"
        : absent
          ? "not_reported_for_session"
          : "unknown";
  return result;
}
export function programmeWrittenExam(p: Programme): WrittenExam {
  const sources = p.sources ?? [],
    ids = new Set(sources.map((s) => s.id));
  const result = p.writtenExam
    ? structuredClone(p.writtenExam)
    : extractWrittenExam(
        sources.flatMap((s) => [
          { sourceId: s.id, text: s.content ?? s.excerpt },
          ...(s.images ?? [])
            .filter((i) => i.text)
            .map((i) => ({
              sourceId: s.id,
              text: i.text!,
              imageIndex: i.index,
            })),
        ]),
      );
  if (!writtenExamSchema.safeParse(result).success)
    throw new ApiError(
      422,
      "WRITTEN_EXAM_INVALID",
      "笔试记录格式无效，请核查题目与来源",
    );
  if (
    result.evidence.some((e) => !ids.has(e.sourceId)) ||
    result.questions.some(
      (q) => !q.sourceIds.length || q.sourceIds.some((id) => !ids.has(id)),
    )
  )
    throw new ApiError(
      422,
      "WRITTEN_EXAM_SOURCE_INVALID",
      "笔试记录引用了不存在的来源",
    );
  for (const q of (p.questions ?? []).filter(isWrittenQuestion)) {
    if (!q.sourceIds.length || q.sourceIds.some((id) => !ids.has(id)))
      throw new ApiError(
        422,
        "WRITTEN_EXAM_SOURCE_INVALID",
        "笔试题目缺少有效来源",
      );
    const existing = result.questions.find((w) => w.text === q.zh);
    if (existing)
      existing.sourceIds = [
        ...new Set([...existing.sourceIds, ...q.sourceIds]),
      ];
    else
      result.questions.push({
        id: "written-" + (result.questions.length + 1),
        text: q.zh,
        sourceIds: [...q.sourceIds],
        completeness: "recall",
      });
  }
  if (result.questions.length)
    result.status = result.evidence.some((e) => e.finding === "absent")
      ? "conflicting"
      : "present";
  return result;
}
export function attachWrittenExam(report: Report, p: Programme): Report {
  const writtenExam = programmeWrittenExam(p);
  const required = new Set([
    ...writtenExam.evidence.map((e) => e.sourceId),
    ...writtenExam.questions.flatMap((q) => q.sourceIds),
  ]);
  return {
    ...report,
    writtenExam,
    sources: [
      ...report.sources,
      ...(p.sources ?? []).filter(
        (s) => required.has(s.id) && !report.sources.some((r) => r.id === s.id),
      ),
    ],
  };
}
export const writtenExamStatus: Record<WrittenExam["status"], string> = {
  present: "有笔试",
  absent: "无笔试",
  not_reported_for_session:
    "有历史场次明确表示没有笔试，仅适用于对应场次，不能推广到所有轮次。",
  conflicting:
    "历史场次安排存在差异：既有笔试记录，也有明确无笔试的记录。本次以邀请为准。",
  unknown: "现有资料尚不足以判断是否有笔试；未找到记录不等于没有笔试。",
};
export function reportWrittenExam(report: Report): WrittenExam {
  return (
    report.writtenExam ??
    programmeWrittenExam({
      sources: report.sources,
      questions: report.summaryQuestions ?? [],
    } as Programme)
  );
}
