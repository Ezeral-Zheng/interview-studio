"use client";
import { useEffect, useState } from "react";
import type { ArchivedPost } from "@/lib/collection-archive";
import { api, Button, Notice } from "./ui";

type Run = {
  id: string;
  status: string;
  createdAt: string;
  legacyMetadataOnly?: boolean;
};
type Archive = {
  run: Run;
  posts: ArchivedPost[];
  requests: {
    id: string;
    sequence: number;
    status: string;
    endpoint: string;
    httpStatus?: number;
  }[];
};
const decisionText = {
  pending: "待处理",
  included: "纳入",
  excluded: "排除",
  review: "待复核",
};

export function CollectionArchivePanel({
  programmeId,
  version,
}: {
  programmeId: string;
  version: number;
}) {
  const [open, setOpen] = useState(false),
    [runs, setRuns] = useState<Run[]>([]),
    [selected, setSelected] = useState(""),
    [archive, setArchive] = useState<Archive | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    api<{ runs: Run[] }>(`/admin/programmes/${programmeId}/collection-runs`, {
      signal: controller.signal,
    })
      .then((r) => {
        setRuns(r.runs);
        setSelected(r.runs[0]?.id ?? "");
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [open, programmeId, version]);
  useEffect(() => {
    if (!open || !selected) return;
    const controller = new AbortController();
    api<Archive>(`/admin/collection-runs/${selected}`, {
      signal: controller.signal,
    })
      .then((r) => {
        setArchive(r);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [open, selected]);
  return (
    <section className="section-card">
      <Button variant="secondary" onClick={() => setOpen(!open)}>
        {open ? "收起采集台账" : "查看原始采集与筛选记录"}
      </Button>
      {open && (
        <div>
          {error && <Notice error>{error}</Notice>}
          <p className="small-copy">
            原始资料和筛选结果分开保存。可逐篇查看正文、判断原因，并下载对应接口响应。
          </p>
          {runs.length > 0 ? (
            <label className="field">
              采集批次
              <select
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setArchive(null);
                }}
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {new Date(r.createdAt).toLocaleString("zh-CN")} ·{" "}
                    {r.legacyMetadataOnly ? "旧版记录" : "原始资料存档"} ·{" "}
                    {r.status}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>暂无原始采集存档。</p>
          )}
          {archive?.run.id === selected && (
            <>
              <p>
                候选帖子 {archive.posts.length} 篇 · 接口请求{" "}
                {archive.requests.length} 次
              </p>
              {archive.run.legacyMetadataOnly && (
                <Notice>旧版只保留批次台账，不能据此还原缺失正文。</Notice>
              )}
              {archive.posts.map((p, index) => (
                <details key={p.id}>
                  <summary>
                    {index + 1}. {p.title || p.id} ·{" "}
                    {decisionText[p.decision.status]}
                  </summary>
                  <p>{p.decision.reason}</p>
                  <p>
                    <a href={p.url} target="_blank" rel="noreferrer">
                      原帖链接
                    </a>
                    {p.requestId && (
                      <>
                        {" "}
                        ·{" "}
                        <a
                          href={`/api/admin/collection-runs/${selected}/responses/${p.requestId}`}
                          download
                        >
                          下载原始响应
                        </a>
                      </>
                    )}
                  </p>
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      maxHeight: 360,
                      overflow: "auto",
                    }}
                  >
                    {p.content === undefined
                      ? "尚未解析出正文，请查看原始响应及处理记录。"
                      : p.content || "原帖正文为空。"}
                  </pre>
                  <details>
                    <summary>判断历史</summary>
                    <ul>
                      {p.history.map((h, i) => (
                        <li key={i}>
                          {h.at} · {decisionText[h.status]}：{h.reason}
                        </li>
                      ))}
                    </ul>
                  </details>
                </details>
              ))}
              <details>
                <summary>全部接口响应</summary>
                <ul>
                  {archive.requests.map((r) => (
                    <li key={r.id}>
                      {r.sequence}. {r.endpoint} · {r.httpStatus ?? r.status} ·{" "}
                      <a
                        href={`/api/admin/collection-runs/${selected}/responses/${r.id}`}
                        download
                      >
                        下载响应
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      )}
    </section>
  );
}
