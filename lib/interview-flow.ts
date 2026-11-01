import type { InterviewFlow, Report } from "./types";

export const flowBasisLabel = {
  invitation: "邀请材料已明确",
  history: "历史面经参考",
  unknown: "尚未确认",
} as const;

export function unknownInterviewFlow(overview: string): InterviewFlow {
  return {
    overview,
    steps: [
      {
        title: "先核对本次邀请",
        description:
          "本次是否安排笔试、个人问答或小组讨论，以及语言、人数、时长和先后顺序，尚未确认。请以实际邀请和学校通知为准。",
        preparation:
          "核对日期、时区、地点或线上入口、报到要求；熟悉个人材料，并为可能出现的交流和追问做好准备。",
        basis: "unknown",
        sourceIds: [],
        materialIds: [],
      },
    ],
    variations: [
      "不同场次和教授可能采用不同环节，历史安排不代表本次固定流程。",
    ],
  };
}

export function reportInterviewFlow(report: Report): InterviewFlow {
  return (
    report.interviewFlow ??
    unknownInterviewFlow(
      "旧版报告尚未包含独立流程说明。无法据此确认本次面试安排，请核对实际邀请。",
    )
  );
}
