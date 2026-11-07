"use client";
import { useState } from "react";
import type { Report, QuestionCard } from "@/lib/types";
import { questionGroups } from "@/lib/document-format";
import { PostLinks } from "./post-links";
import { referencedSources } from "@/lib/post-links";
import { Button } from "./ui";
export function CurrentReportView({
  report,
  orderId,
  onFeedback,
}: {
  report: Report;
  orderId?: string;
  onFeedback?: () => void;
}) {
  const groups = questionGroups(report),
    flow = report.interviewFlow!,
    [sources, setSources] = useState(false);
  return (
    <div className="report-view current-report">
      <header className="report-cover">
        <div>
          <span className="eyebrow">INTERVIEW STUDIO</span>
          <p>{report.programmeLabel}</p>
          <h1>{report.productType === "summary" ? "面试总结" : "面试准备"}</h1>
        </div>
      </header>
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
                href={`/api/orders/${orderId}/export?version=${report.version}`}
                target="_blank"
                rel="noreferrer"
              >
                打印 / 另存 PDF
              </a>
            </>
          )}
        </div>
      </div>
      <nav className="paper report-contents" aria-label="报告目录">
        <h2>目录</h2>
        <ol>
          <li>
            <a href="#interview-flow">面试流程</a>
          </li>
          {groups.map((g) => (
            <li key={g.id}>
              <a href={"#" + g.id}>{g.title}</a>
              <ol>
                {g.questions.map((q, i) => (
                  <li key={q.id}>
                    <a href={"#question-" + q.id}>
                      {i + 1}. {q.title || q.zh}
                    </a>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </nav>
      <section className="paper mt" id="interview-flow">
        <h2>面试流程</h2>
        <p className="body-copy">{flow.overview}</p>
        <p>
          笔试情况：
          {report.writtenExam?.status === "present" ? "有笔试" : "无笔试"}
        </p>
        <ol className="interview-flow-steps">
          {flow.steps.map((s, i) => (
            <li key={i}>
              <h3>{s.title}</h3>
              <p className="body-copy">{s.description}</p>
            </li>
          ))}
        </ol>
        {flow.variations.map((v, i) => (
          <p className="small-copy" key={i}>
            {v}
          </p>
        ))}
      </section>
      {groups.map((g) => (
        <section className="paper mt" key={g.id} id={g.id}>
          <h2>{g.title}</h2>
          {g.questions.map((q, i) => {
            const a = q as QuestionCard;
            return (
              <article
                className="current-question"
                id={"question-" + q.id}
                key={q.id}
              >
                <h3>
                  {i + 1}. {q.title || q.zh}
                </h3>
                <p className="body-copy">{q.zh}</p>
                {q.en && q.en !== q.zh && (
                  <p className="english-question">{q.en}</p>
                )}
                {report.productType !== "summary" &&
                  (a.points?.length ? (
                    <>
                      <h4>论述思路</h4>
                      <ol>
                        {a.points.map((p, j) => (
                          <li key={j}>{p.zh}</li>
                        ))}
                      </ol>
                      <h4>英文表达要点</h4>
                      <ol>
                        {a.points.map((p, j) => (
                          <li key={j}>{p.en}</li>
                        ))}
                      </ol>
                    </>
                  ) : (
                    <>
                      <h4>
                        {a.answerMode === "written"
                          ? "解答 / Solution"
                          : "英文回答"}
                      </h4>
                      <p className="answer-copy">{a.english}</p>
                      <h4>中文对照</h4>
                      <p className="answer-copy">{a.chinese}</p>
                    </>
                  ))}
                <details>
                  <summary>相关面经来源</summary>
                  <PostLinks
                    sources={referencedSources(report.sources, q.sourceIds)}
                  />
                </details>
              </article>
            );
          })}
        </section>
      ))}
      <section className="paper mt">
        <button className="text-link" onClick={() => setSources(!sources)}>
          查看面经来源
        </button>
        {sources &&
          report.sources.map((s) => <PostLinks key={s.id} sources={[s]} />)}
      </section>
    </div>
  );
}
