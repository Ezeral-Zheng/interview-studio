"use client";
import { useRef, useState } from "react";
import type { Order, OrderHistory as History } from "@/lib/types";
import { api, Button, Empty, Notice, Status, fmt } from "./ui";
export function OrderHistory({
  initial,
  onOpen,
  onNew,
}: {
  initial: History;
  onOpen: (order: Order) => void;
  onNew: () => void;
}) {
  const [rows, setRows] = useState(initial.orders),
    [cursor, setCursor] = useState(initial.nextCursor),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [applied, setApplied] = useState({ q: "", status: "" }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  const load = async (more = false) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const filters = more ? applied : { q: query.trim(), status };
    try {
      const params = new URLSearchParams({ limit: "20", ...filters });
      if (more && cursor) params.set("cursor", cursor);
      const r = await api<History>("/orders?" + params);
      setRows((old) => (more ? [...old, ...r.orders] : r.orders));
      setCursor(r.nextCursor);
      setApplied(filters);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <form
        className="history-filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
        aria-busy={busy}
      >
        <label className="field">
          搜索订单
          <input
            type="search"
            placeholder="学校、专业或订单号"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="field">
          订单状态
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">全部状态</option>
            {[
              ["draft", "待付款"],
              ["paid", "已付款"],
              ["processing", "处理中"],
              ["waiting_knowledge", "项目资料准备中"],
              ["needs_input", "待补充材料"],
              ["failed", "需要处理"],
              ["delivered", "已交付"],
              ["refunding", "退款处理中"],
              ["refunded", "已退款"],
              ["cancelled", "已取消"],
            ].map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" disabled={busy}>
          {busy ? "正在查询…" : "查询"}
        </Button>
      </form>
      {error && <Notice error>{error} 请重试查询，已有列表仍保留。</Notice>}
      {rows.length ? (
        <div className="prepare-history">
          {rows.map((o) => (
            <button key={o.id} onClick={() => onOpen(o)}>
              <div>
                <span>
                  {o.school} · {o.id.slice(-8).toUpperCase()} · 更新于{" "}
                  {fmt(o.updatedAt)}
                </span>
                <h3>{o.programmeName}</h3>
                <small>
                  {o.productType === "summary"
                    ? "项目面经汇总"
                    : "定制面试准备"}{" "}
                  · ¥{o.amount.toFixed(2)}
                </small>
              </div>
              <Status value={o.status} />
              <span aria-hidden="true">→</span>
            </button>
          ))}
        </div>
      ) : (
        <Empty
          title={
            applied.q || applied.status
              ? "没有符合条件的订单"
              : "还没有准备报告"
          }
          description={
            applied.q || applied.status
              ? "试试其他关键词或订单状态。"
              : "选择目标项目，上传材料，即可开始。"
          }
          action={
            !applied.q && !applied.status ? (
              <Button onClick={onNew}>开始准备</Button>
            ) : undefined
          }
        />
      )}
      {cursor && (
        <Button
          className="mt"
          variant="secondary"
          disabled={busy}
          onClick={() => void load(true)}
        >
          {busy ? "正在读取…" : "加载更多"}
        </Button>
      )}
    </>
  );
}
