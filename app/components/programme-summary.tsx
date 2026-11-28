"use client";
import type { Report } from "@/lib/types";
import { referencedSources } from "@/lib/post-links";
import { PostLinks } from "./post-links";
import { Button, Tag } from "./ui";
import { WrittenExamSection } from "./written-exam";
import { PostImageText } from "./post-image-text";
import { studentReportOverview, studentSourceType } from "@/lib/student-copy";

export function ProgrammeSummaryView({
  report,
  orderId,
  onFeedback,
}: {
  report: Report;
  orderId?: string;
  onFeedback?: () => void;
}) {
  const questions = report.summaryQuestions ?? [];
  return (
    <div className="report-view">
      <div className="report-cover">
        <div>
          <span className="eyebrow">PROGRAMME INTERVIEW SUMMARY</span>
          <h1>{report.title}</h1>
          <p>{report.summary}</p>
          <Tag tone="green">项目面经汇总 · V{report.version}</Tag>
        </div>
      </div>
      <div className="report-toolbar">
        <div className="flex-actions">
          {onFeedback && (
            <Button variant="ghost" onClick={onFeedback}>
              反馈纠错
            </Button>
          )}
          {orderId && (
            <>
              <a
                className="btn btn-secondary"
                href={`/api/orders/${orderId}/export.docx?version=${report.version}`}
              >
                下载 Word
              </a>
              <a
                className="btn btn-secondary"
                href={`/api/orders/${orderId}/export.pdf?version=${report.version}`}
                download
              >
                下载 PDF
              </a>
            </>
          )}
        </div>
      </div>
      <section className="paper">
        <h2>项目面经概览</h2>
        <p className="body-copy">{studentReportOverview(report)}</p>
      </section>
      <section className="paper mt">
        <h2>历史题目与考察意图</h2>
        {questions.map((q, index) => (
          <article className="summary-question" key={q.id}>
            <Tag>历史面经题目</Tag>
            <h3>
              {index + 1}. {q.zh}
            </h3>
            <p>{q.en}</p>
            <p className="body-copy">
              <strong>考察意图：</strong>
              {q.intent}
            </p>
            <PostLinks
              sources={referencedSources(report.sources, q.sourceIds)}
            />
          </article>
        ))}
      </section>
      <WrittenExamSection report={report} />
      <section className="paper mt">
        <h2>来源列表 · {report.sources.length}</h2>
        {report.sources.map((s) => (
          <article className="summary-question" key={s.id}>
            <p className="small-copy">
              {s.publishedAt || "日期未记录"} · {studentSourceType(s.type)}
            </p>
            <p className="body-copy">{s.excerpt}</p>
            <PostImageText source={s} />
            <PostLinks sources={[s]} />
          </article>
        ))}
      </section>
      <section className="paper mt">
        <h2>资料说明</h2>
        {report.gaps.map((gap) => (
          <p className="small-copy" key={gap}>
            {gap}
          </p>
        ))}
        <p className="small-copy">交付于 {report.createdAt.slice(0, 10)}</p>
      </section>
    </div>
  );
}
