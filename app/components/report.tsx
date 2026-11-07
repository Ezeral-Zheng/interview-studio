"use client";
import { CurrentReportView } from "./current-report";
import { useState, useEffect } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Link2,
  Target,
} from "lucide-react";
import { referencedSources } from "@/lib/post-links";
import { PostLinks } from "./post-links";
import { ProgrammeSummaryView } from "./programme-summary";
import { WrittenExamSection } from "./written-exam";
import { PostImageText } from "./post-image-text";
import { reportInterviewFlow, flowBasisLabel } from "@/lib/interview-flow";
import type { Report, QuestionCard, Source } from "@/lib/types";
import { Button, Tag, Modal, External, Notice } from "./ui";
export function ReportView({
  report,
  orderId,
  onFeedback,
}: {
  report: Report;
  orderId?: string;
  onFeedback?: () => void;
}) {
  const [tab, setTab] = useState("overview"),
    [expanded, setExpanded] = useState<string[]>([report.core?.[0]?.id || ""]),
    [sourceIds, setSourceIds] = useState<string[] | null>(null),
    [practiced, setPracticed] = useState<string[]>([]),
    [copied, setCopied] = useState("");
  useEffect(() => {
    try {
      // Hydrate persisted practice markers after the client mounts; no report text is stored.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPracticed(
        JSON.parse(localStorage.getItem("practice-" + report.id) || "[]"),
      );
    } catch {}
  }, [report.id]);
  const practice = (id: string) => {
    const next = practiced.includes(id)
      ? practiced.filter((x) => x !== id)
      : [...practiced, id];
    setPracticed(next);
    localStorage.setItem("practice-" + report.id, JSON.stringify(next));
  };
  const copy = async (q: QuestionCard) => {
    try {
      await navigator.clipboard.writeText(q.english + "\n\n" + q.chinese);
      setCopied(q.id);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("复制失败，请手动选择文字");
    }
  };
  const tabs = [
    ["overview", "准备总览"],
    ["core", `核心问答 ${report.core?.length || 0}`],
    ["extensions", `深入追问 ${report.extensions?.length || 0}`],
    ["written", "笔试情况与题目"],
    ["sources", "来源依据"],
  ];
  const flow = reportInterviewFlow(report);
  if (report.formatVersion === 4)
    return (
      <CurrentReportView
        report={report}
        orderId={orderId}
        onFeedback={onFeedback}
      />
    );
  if (report.productType === "summary")
    return (
      <ProgrammeSummaryView
        report={report}
        orderId={orderId}
        onFeedback={onFeedback}
      />
    );
  return (
    <div className="report-view">
      <div className="report-cover">
        <div>
          <span className="eyebrow">YOUR INTERVIEW PLAYBOOK</span>
          <h1>{report.title}</h1>
          <p>{report.summary}</p>
          <div className="tag-row">
            <Tag tone="green">V{report.version} · 准备报告</Tag>
            {report.fictional && (
              <Tag tone="orange">虚构学生，仅用于产品演示</Tag>
            )}
          </div>
        </div>
        <div className="report-cover-icon">
          <BookOpen size={45} strokeWidth={1} />
        </div>
      </div>
      <div className="report-toolbar">
        <div className="tabs">
          {tabs.map(([id, name]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => setTab(id)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex-actions">
          {onFeedback && (
            <Button variant="ghost" onClick={onFeedback}>
              反馈纠错
            </Button>
          )}
          {orderId && (
            <a
              className="btn btn-secondary"
              href={`/api/orders/${orderId}/export.docx?version=${report.version}`}
            >
              <Download size={15} />
              下载 Word
            </a>
          )}
          {orderId && (
            <a
              className="btn btn-secondary"
              href={`/api/orders/${orderId}/export?version=${report.version}`}
              target="_blank"
              rel="noreferrer"
            >
              <Download size={15} />
              打印 / 另存 PDF
            </a>
          )}
        </div>
      </div>
      {tab === "overview" && (
        <div className="report-grid">
          <div className="report-main">
            <section className="paper" aria-label="面试流程情况">
              <span className="section-number">01 / INTERVIEW FLOW</span>
              <h2>面试流程情况</h2>
              <p className="body-copy">{flow.overview}</p>
              <ol className="interview-flow-steps">
                {flow.steps.map((step, index) => (
                  <li key={index}>
                    <div className="interview-flow-heading">
                      <h3>
                        {index + 1}. {step.title}
                      </h3>
                      <Tag
                        tone={
                          step.basis === "invitation"
                            ? "green"
                            : step.basis === "unknown"
                              ? "orange"
                              : undefined
                        }
                      >
                        {flowBasisLabel[step.basis]}
                      </Tag>
                    </div>
                    <p className="body-copy">{step.description}</p>
                    <p className="interview-flow-preparation">
                      <strong>你可以准备：</strong>
                      {step.preparation}
                    </p>
                    {step.basis === "invitation" && (
                      <p className="small-copy">依据材料：已提交的面试邀请</p>
                    )}
                    <PostLinks
                      sources={referencedSources(
                        report.sources,
                        step.sourceIds,
                      )}
                    />
                  </li>
                ))}
              </ol>
              {flow.variations.length > 0 && (
                <div className="interview-flow-variations">
                  <h3>场次差异与未确认事项</h3>
                  {flow.variations.map((item, index) => (
                    <p className="small-copy" key={index}>
                      {item}
                    </p>
                  ))}
                </div>
              )}
            </section>
            <section className="paper">
              <span className="section-number">02 / PRIORITIES</span>
              <h2>先把这些，准备扎实。</h2>
              <div className="priority-list">
                {report.priorities.map((p, i) => (
                  <div key={i}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    <p>{p}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="paper">
              <span className="section-number">
                03 / UNDERSTAND THE INTERVIEW
              </span>
              <h2>这个项目，想了解怎样的你？</h2>
              <p className="body-copy">{report.overview}</p>
              <div className="theme-list">
                {report.themes.map((t, i) => (
                  <div key={i}>
                    <h3>{t.name}</h3>
                    <p>{t.intent}</p>
                    <small>避免：{t.avoid.replace(/^避免[：:]?/, "")}</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="paper">
              <span className="section-number">04 / YOUR STORY</span>
              <h2>把经历连成自己的表达。</h2>
              <blockquote>{report.positioning}</blockquote>
              <div className="strengths">
                {report.strengths.map((s, i) => (
                  <div key={i}>
                    <Target size={18} />
                    <div>
                      <h3>{s.title}</h3>
                      <p>{s.evidence}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <aside className="report-aside">
            <div className="paper green-paper">
              <span className="eyebrow">A LITTLE EVERY DAY</span>
              <h3>你的练习安排</h3>
              {report.plan.map((d, i) => (
                <div className="plan-item" key={i}>
                  <span>{d.day}</span>
                  {d.tasks.map((t, j) => (
                    <p key={j}>{t}</p>
                  ))}
                </div>
              ))}
              <Button onClick={() => setTab("core")} className="full-width">
                从第一题开始
                <ChevronRight size={16} />
              </Button>
            </div>
            <div className="paper">
              <h3>练过，不等于背熟。</h3>
              <p className="small-copy">
                尝试合上稿子，用自己的话说一次。我们把练习标记保存在当前浏览器。
              </p>
              <div className="practice-progress">
                <strong>{practiced.length}</strong>
                <span>/ {report.core.length} 题已练习</span>
              </div>
              <div className="meter">
                <i
                  style={{
                    width: `${Math.min(100, (practiced.length / report.core.length) * 100)}%`,
                  }}
                />
              </div>
            </div>
            {report.gaps.length > 0 && (
              <div className="paper">
                <h3>还可以补充</h3>
                {report.gaps.map((g, i) => (
                  <p className="small-copy" key={i}>
                    {g}
                  </p>
                ))}
              </div>
            )}
            <div className="footnote">
              <FileText size={15} />
              <p>
                历史问题提供准备方向，不代表本次必问。面试安排以你的邀请为准。
              </p>
            </div>
          </aside>
        </div>
      )}
      {tab === "written" && <WrittenExamSection report={report} />}
      {tab === "core" && (
        <div className="question-list">
          {report.core.map((q, i) => {
            const open = expanded.includes(q.id);
            return (
              <article
                className={`question-card ${open ? "expanded" : ""}`}
                key={q.id}
              >
                <button
                  className="question-toggle"
                  onClick={() =>
                    setExpanded(
                      open
                        ? expanded.filter((x) => x !== q.id)
                        : [...expanded, q.id],
                    )
                  }
                  aria-expanded={open}
                >
                  <span className="q-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="q-titles">
                    <span>{q.zh}</span>
                    <small>{q.en}</small>
                  </span>
                  <span className="q-tag">
                    <Tag tone={q.type === "history" ? "green" : "neutral"}>
                      {q.type === "history"
                        ? "历史题"
                        : q.type === "personal"
                          ? "履历追问"
                          : "补充练习"}
                    </Tag>
                  </span>
                  <ChevronDown size={18} />
                </button>
                {open && (
                  <div className="question-content">
                    <div className="question-intent">
                      <Target size={17} />
                      <p>
                        <strong>回答要证明什么</strong>
                        {q.intent}
                      </p>
                    </div>
                    <div className="answer-logic">
                      {q.logic.map((l, j) => (
                        <span key={j}>
                          <i>{j + 1}</i>
                          {l}
                        </span>
                      ))}
                    </div>
                    <div className="answer-columns">
                      <div>
                        <span className="eyebrow">SAY IT IN ENGLISH</span>
                        <p className="english-answer">{q.english}</p>
                      </div>
                      <div>
                        <span className="eyebrow">理解你的回答</span>
                        <p>{q.chinese}</p>
                      </div>
                    </div>
                    <div className="practice-tips">
                      <h4>练习提醒</h4>
                      {q.tips.map((t, j) => (
                        <p key={j}>{t}</p>
                      ))}
                    </div>
                    {q.evidence.length > 0 && (
                      <details className="evidence">
                        <summary>对应的个人材料依据</summary>
                        {q.evidence.map((e, j) => {
                          const fact = report.facts.find((f) => f.id === e);
                          return (
                            <p key={j}>
                              {fact ? (
                                <>
                                  <b>{fact.id}</b> · 材料 {fact.materialId}
                                  <br />
                                  {fact.quote}
                                </>
                              ) : (
                                e
                              )}
                            </p>
                          );
                        })}
                      </details>
                    )}
                    <PostLinks
                      sources={referencedSources(report.sources, q.sourceIds)}
                    />
                    <div className="question-footer">
                      <button
                        className="text-link"
                        onClick={() => setSourceIds(q.sourceIds)}
                      >
                        <Link2 size={14} />
                        {q.sourceIds.length
                          ? `查看 ${q.sourceIds.length} 条来源`
                          : "查看题目来源说明"}
                      </button>
                      <div className="flex-actions">
                        <Button variant="ghost" onClick={() => copy(q)}>
                          <Copy size={14} />
                          {copied === q.id ? "已复制" : "复制回答"}
                        </Button>
                        <Button
                          variant={
                            practiced.includes(q.id) ? "secondary" : "primary"
                          }
                          onClick={() => practice(q.id)}
                        >
                          <Check size={14} />
                          {practiced.includes(q.id) ? "已练习" : "标记已练习"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {tab === "extensions" && (
        <div className="extension-grid">
          {report.extensions.map((q, i) => (
            <article className="paper extension" key={i}>
              <span className="section-number">
                FOLLOW-UP {String(i + 1).padStart(2, "0")}
              </span>
              <h3>{q.zh}</h3>
              <p className="extension-en">{q.en}</p>
              <p className="small-copy">{q.intent}</p>
              <ol>
                {q.outline.map((o, j) => (
                  <li key={j}>{o}</li>
                ))}
              </ol>
              <PostLinks
                sources={referencedSources(report.sources, q.sourceIds)}
              />
              {q.sourceIds.length > 0 && (
                <button
                  className="text-link"
                  onClick={() => setSourceIds(q.sourceIds)}
                >
                  查看依据
                  <ChevronRight size={13} />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      {tab === "sources" && (
        <div className="paper">
          <SectionSources sources={report.sources} />
          <div className="checks">
            <h3>报告自动检查</h3>
            {report.checks.map((c, i) => (
              <div key={i}>
                <Tag tone={c.passed ? "green" : "orange"}>
                  {c.passed ? "通过" : "需留意"}
                </Tag>
                <span>
                  {c.name} · {c.detail}
                </span>
              </div>
            ))}
          </div>
          {report.facts.length > 0 && (
            <details className="evidence">
              <summary>个人事实与材料对应</summary>
              {report.facts.map((f, i) => (
                <p key={i}>
                  <b>{f.id}</b> · {f.materialId}
                  <br />
                  {f.quote}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {sourceIds !== null && (
        <Modal title="这道问题的来源" onClose={() => setSourceIds(null)}>
          {sourceIds.length ? (
            <SectionSources
              sources={report.sources.filter((s) => sourceIds.includes(s.id))}
            />
          ) : (
            <Notice>
              这是一道结合个人经历或准备需要生成的练习问题，不是历史真题。
            </Notice>
          )}
        </Modal>
      )}
    </div>
  );
}
function SectionSources({ sources }: { sources: Source[] }) {
  return (
    <div className="source-list">
      {sources.length === 0 && (
        <p className="small-copy">
          本题没有对应的历史来源，属于个人预设或补充练习。
        </p>
      )}
      {sources.map((s) => (
        <article key={s.id}>
          <div className="tag-row">
            <Tag>{s.id}</Tag>
            <span className="muted">
              {s.type}
              {s.publishedAt ? " · " + s.publishedAt : ""}
            </span>
          </div>
          <h3>{s.title}</h3>
          <p>{s.excerpt}</p>
          <PostImageText source={s} />
          <External href={s.url}>{s.url}</External>
        </article>
      ))}
    </div>
  );
}
