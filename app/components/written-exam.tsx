import type { Report } from "@/lib/types";
import { reportWrittenExam, writtenExamStatus } from "@/lib/written-exam";
import { referencedSources } from "@/lib/post-links";
import { PostLinks } from "./post-links";

export function WrittenExamSection({ report }: { report: Report }) {
  const exam = reportWrittenExam(report);
  return (
    <section className="paper mt">
      <h2>笔试情况与题目</h2>
      <p className="body-copy">{writtenExamStatus[exam.status]}</p>
      {exam.evidence.map((e, i) => (
        <div key={i} className="summary-question">
          <p className="small-copy">
            {e.finding === "present" ? "笔试记录" : "该场无笔试记录"}：
            {e.imageIndex ? `图片${e.imageIndex} · ` : ""}
            {e.quote}
          </p>
          <PostLinks
            sources={referencedSources(report.sources, [e.sourceId])}
          />
        </div>
      ))}
      {exam.questions.length > 0 ? (
        <>
          <h3>笔试题目与回忆片段 · {exam.questions.length}条</h3>
          {exam.questions.map((q, i) => (
            <article className="summary-question" key={q.id}>
              <h3>笔试题 {i + 1}</h3>
              <p className="body-copy" style={{ whiteSpace: "pre-wrap" }}>
                {q.text}
              </p>
              {!!q.locations?.length && (
                <p className="small-copy">
                  图片依据：
                  {q.locations
                    .map(
                      (l) =>
                        `${report.sources.find((s) => s.id === l.sourceId)?.title ?? l.sourceId} · 图片${l.imageIndex}`,
                    )
                    .join("；")}
                </p>
              )}
              <p className="small-copy">
                {q.completeness === "partial"
                  ? "考点或不完整回忆，题目条件尚不完整。"
                  : "历史题目回忆；具体条件以原帖为准。"}
              </p>
              <PostLinks
                sources={referencedSources(report.sources, q.sourceIds)}
              />
            </article>
          ))}
        </>
      ) : (
        <p className="small-copy">
          当前资料未保存可列出的笔试题干，不以预测题补充历史题目。
        </p>
      )}
    </section>
  );
}
