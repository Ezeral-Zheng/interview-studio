import { imageReadComplete } from "./post-image-status";
import type { Programme } from "./types";
import { ApiError } from "./core";
import { isWrittenQuestion } from "./written-exam";

export const MIN_INTERVIEW_QUESTIONS = 21;

export function interviewQuestionCount(p: Programme): number {
  const sources = new Set((p.sources ?? []).map((s) => s.id));
  return new Set(
    (p.questions ?? [])
      .filter(
        (q) =>
          !isWrittenQuestion(q) &&
          q.zh.trim() &&
          q.en.trim() &&
          q.sourceIds.length > 0 &&
          q.sourceIds.every((id) => sources.has(id)),
      )
      .map((q) =>
        q.zh
          .normalize("NFKC")
          .replace(/[\s？?。]/g, "")
          .toLowerCase(),
      ),
  ).size;
}

export function isProgrammeUnavailable(p?: Programme): boolean {
  return p?.status === "unavailable" || Boolean(p?.unavailability);
}

export function programmeUnavailableMessage(): string {
  return "我们已检索该专业的面经，但目前资料不足，暂不支持购买。";
}

export function assertProgrammeAvailable(p: Programme): void {
  if (isProgrammeUnavailable(p))
    throw new ApiError(
      409,
      "PROGRAMME_UNAVAILABLE",
      programmeUnavailableMessage(),
    );
}

// Call only after a complete collection / verified curation, never on partial reads.
export function applyInterviewQuestionMinimum(p: Programme): Programme {
  if (
    (p.sources ?? []).some((source) =>
      source.images?.some((image) => !imageReadComplete(image)),
    )
  )
    throw new ApiError(
      422,
      "KNOWLEDGE_READ_INCOMPLETE",
      "面经图片尚未完整读取，请先核查原始资料，不能据此判断题量不足",
    );
  const count = interviewQuestionCount(p);
  if (count >= MIN_INTERVIEW_QUESTIONS) {
    const next: Programme = { ...p, questionMinimumPolicy: 1 };
    delete next.unavailability;
    return next;
  }
  return {
    ...p,
    questionMinimumPolicy: 1,
    status: "unavailable",
    unavailability: {
      code: "INTERVIEW_QUESTION_COUNT_TOO_LOW",
      interviewQuestionCount: count,
      minimumRequired: MIN_INTERVIEW_QUESTIONS,
      checkedAt: new Date().toISOString(),
    },
  };
}
