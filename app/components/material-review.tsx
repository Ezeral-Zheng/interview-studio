"use client";
import { useState } from "react";
import { Check, FileText, ArrowRight } from "lucide-react";
import type { Material, Order } from "@/lib/types";
import type { MaterialDecision } from "@/lib/material-review";
import { Button, Notice, Tag } from "./ui";

const kinds = {
  ps: "PS · 个人陈述",
  cv: "CV · 简历",
  invitation: "面试邀请",
  extra: "额外经历材料",
};
function finalText(m: Material, d?: MaterialDecision) {
  if (!d) return "";
  if (d.action === "replace") return (d.text || "").trim();
  if (d.action === "supplement")
    return ((m.text || "") + "\n\n用户补充内容：\n" + (d.text || "")).trim();
  return (m.text || "").trim();
}
function choiceError(m: Material, d?: MaterialDecision) {
  if (!d) return "请选择这份材料的处理方式";
  if (d.action !== "confirm" && !d.text?.trim())
    return d.action === "replace"
      ? "请粘贴这份材料的完整正文"
      : "请填写遗漏的内容";
  const text = finalText(m, d),
    minimum = ["ps", "cv"].includes(m.kind) ? 30 : 1;
  if (text.replace(/\u0000/g, "").trim().length < minimum)
    return `正文至少需要 ${minimum} 个字符，请补充或重新粘贴`;
  if (text.length > 24000) return "这份材料的最终正文需控制在 24,000 字以内";
  return "";
}
export function MaterialReview({
  order,
  busy,
  onConfirm,
}: {
  order: Order;
  busy: boolean;
  onConfirm: (input: {
    version: number;
    materials: MaterialDecision[];
  }) => void;
}) {
  const [choices, setChoices] = useState<Record<string, MaterialDecision>>({});
  const ready = order.materials.every((m) => !choiceError(m, choices[m.id]));
  const total = order.materials.reduce(
    (n, m) => n + finalText(m, choices[m.id]).length,
    0,
  );
  const confirmed = order.materials.filter(
    (m) => !choiceError(m, choices[m.id]),
  ).length;
  const choose = (m: Material, action: MaterialDecision["action"]) =>
    setChoices((c) => ({
      ...c,
      [m.id]: {
        id: m.id,
        action,
        text: c[m.id]?.action === action ? c[m.id].text : "",
      },
    }));
  return (
    <section className="material-review-flow" aria-label="核对材料解析结果">
      <div className="paper review-intro">
        <span className="eyebrow">确认材料 · 再准备报告</span>
        <h2>先核对识别结果。</h2>
        <p>
          请确认我们读到的内容准确、完整。有遗漏可以补充；有错误可以重新粘贴全文。
        </p>
        <p className="small-copy">
          你确认后，我们才会结合这些正文整理面经并生成报告。空白或未识别页已在对应材料中提示。
        </p>
      </div>
      {order.materials.map((m, index) => {
        const d = choices[m.id],
          error = choiceError(m, d);
        return (
          <article className="paper review-material" key={m.id}>
            <div className="review-material-heading">
              <div>
                <span className="small-copy">
                  {String(index + 1).padStart(2, "0")} / {kinds[m.kind]}
                </span>
                <h3>
                  <FileText size={18} />
                  {m.name}
                </h3>
              </div>
              {d && !error ? (
                <Tag tone="green">
                  <Check size={13} /> 已核对
                </Tag>
              ) : (
                <Tag>待核对</Tag>
              )}
            </div>
            {!!m.review?.warnings.length && (
              <Notice>
                {m.review.warnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </Notice>
            )}
            <label className="review-text-label" htmlFor={`extracted-${m.id}`}>
              识别出的正文
              {m.review?.pageCount ? ` · 共 ${m.review.pageCount} 页` : ""}
            </label>
            <textarea
              id={`extracted-${m.id}`}
              className="review-extracted"
              value={m.text || ""}
              readOnly
              rows={9}
              placeholder="暂未识别出可用正文。你可以在下方选择「有错误，重新粘贴全文」。"
            />
            <fieldset className="review-choices" disabled={busy}>
              <legend>这份材料的识别结果如何？</legend>
              {(
                [
                  ["confirm", "结果正确", "内容完整，直接采用"],
                  ["supplement", "有遗漏，补充内容", "保留识别正文，追加遗漏"],
                  ["replace", "有错误，重新粘贴全文", "从空白输入框重新开始"],
                ] as const
              ).map(([action, label, hint]) => (
                <label
                  className={d?.action === action ? "selected" : ""}
                  key={action}
                >
                  <input
                    type="radio"
                    name={`review-${m.id}`}
                    checked={d?.action === action}
                    onChange={() => choose(m, action)}
                  />
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {d && d.action !== "confirm" && (
              <div className="review-edit">
                <label htmlFor={`correction-${m.id}`}>
                  {d.action === "replace" ? "粘贴完整正文" : "补充遗漏内容"}
                </label>
                <p className="small-copy">
                  {d.action === "replace"
                    ? "这里的全文会替换上面的识别结果，请包含这份材料所有需要采用的内容。"
                    : "只需补充遗漏的部分，原识别正文会保留。"}
                </p>
                <textarea
                  id={`correction-${m.id}`}
                  value={d.text || ""}
                  disabled={busy}
                  rows={d.action === "replace" ? 12 : 6}
                  maxLength={24000}
                  placeholder={
                    d.action === "replace"
                      ? "从原文件复制完整、正确的正文到这里…"
                      : "补充未识别出的经历、数字或其他内容…"
                  }
                  onChange={(e) =>
                    setChoices((c) => ({
                      ...c,
                      [m.id]: { ...d, text: e.target.value },
                    }))
                  }
                />
                <details className="review-final">
                  <summary>预览最终采用的正文</summary>
                  <pre>{finalText(m, d)}</pre>
                </details>
              </div>
            )}
            {d && error && (
              <p role="status" className="review-validation">
                {error}
              </p>
            )}
          </article>
        );
      })}
      <div className="paper review-submit">
        <div>
          <strong>
            {confirmed} / {order.materials.length} 份材料已核对
          </strong>
          <p className="small-copy">确认后使用最终正文继续，无需重复付款。</p>
          {total > 80000 && (
            <p className="review-validation">
              全部材料正文需控制在 80,000 字以内。
            </p>
          )}
        </div>
        <Button
          disabled={busy || !ready || total > 80000}
          onClick={() =>
            onConfirm({
              version: order.materialVersion,
              materials: order.materials.map((m) => choices[m.id]),
            })
          }
        >
          {busy ? "正在保存确认…" : "确认材料并继续"}
          <ArrowRight size={17} />
        </Button>
      </div>
    </section>
  );
}
