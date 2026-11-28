"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { studentErrorMessage } from "@/lib/student-copy";
import {
  X,
  ArrowUpRight,
  Sparkles,
  LoaderCircle,
  CircleCheck,
  AlertCircle,
} from "lucide-react";
export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api" + path, {
      ...init,
      headers:
        init?.body instanceof FormData
          ? init.headers
          : { "Content-Type": "application/json", ...init?.headers },
    });
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new RequestError(
      "网络连接暂不可用，请检查网络后重试。",
      0,
      "NETWORK_ERROR",
    );
  }
  const data = (await response
    .json()
    .catch(() => ({ error: "服务返回了无法读取的响应，请稍后重试" }))) as {
    error?: string;
    code?: string;
    retryAfter?: number;
  };
  if (!response.ok)
    throw new RequestError(
      path.startsWith("/admin")
        ? data.error || "请求未完成，请稍后重试"
        : studentErrorMessage(
            data.code,
            data.error || "暂时无法完成此操作，请稍后重试。",
            response.status,
          ),
      response.status,
      data.code,
      data.retryAfter ?? Number(response.headers.get("Retry-After") || 0),
    );
  return data as T;
}
export const post = <T,>(path: string, body: unknown = {}) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export function Brand({ admin = false }: { admin?: boolean }) {
  return (
    <a className="brand" href={admin ? "/admin" : "/"}>
      <span className="brand-mark">
        <Sparkles size={23} strokeWidth={1.6} />
      </span>
      <span>
        面试研习室<small>INTERVIEW STUDIO{admin ? " / ADMIN" : ""}</small>
      </span>
    </a>
  );
}
export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}) {
  return (
    <button className={`btn btn-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "green" | "orange" | "neutral" | "red";
}) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}
export function Busy({ text = "正在读取…" }: { text?: string }) {
  return (
    <div className="busy">
      <LoaderCircle className="spin" size={21} />
      <span>{text}</span>
    </div>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? "notice-error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {error ? <AlertCircle size={17} /> : <CircleCheck size={17} />}
      <div>{children}</div>
    </div>
  );
}
let modalCount = 0;
let previousBodyOverflow = "";
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  error,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  error?: string;
}) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    if (modalCount === 0) previousBodyOverflow = document.body.style.overflow;
    modalCount++;
    document.body.style.overflow = "hidden";
    const listener = (event: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (dialogs[dialogs.length - 1] !== dialogRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]',
      );
      if (!nodes?.length) return;
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", listener);
    const timer = setTimeout(
      () =>
        dialogRef.current
          ?.querySelector<HTMLElement>("textarea,input,button")
          ?.focus(),
      30,
    );
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", listener);
      modalCount = Math.max(0, modalCount - 1);
      document.body.style.overflow = modalCount
        ? "hidden"
        : previousBodyOverflow;
      previousFocus?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal ${wide ? "modal-wide" : ""}`}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        </header>
        {error && <Notice error>{error}</Notice>}
        {children}
      </section>
    </div>
  );
}
export const statusText: Record<string, string> = {
  test_paid: "测试已付款",
  done: "已完成",
  draft: "待付款",
  unpaid: "待付款",
  paid: "已付款",
  processing: "生成中",
  queued: "排队中",
  running: "处理中",
  needs_input: "需要处理",
  material_review: "待核对材料",
  failed: "需要处理",
  delivered: "已交付",
  completed: "已完成",
  succeeded: "已完成",
  cancelled: "已取消",
  refunding: "退款处理中",
  refunded: "已退款",
  test_refunded: "测试退款完成",
  requested: "已申请",
  approved: "已同意",
  rejected: "未通过",
  open: "待处理",
  resolved: "已解决",
  accepted: "已接单 · 付款后建库",
  waiting_knowledge: "项目资料准备中",
  needs_review: "资料待核对",
  pending: "待确认",
  closed: "已关闭",
  ready: "已建库",
  insufficient: "资料不足",
  collecting: "建库中",
  new: "未建库",
  active: "可购买",
  paused: "已暂停",
  unavailable: "已下架 · 面试题不足",
};
export const stageText: Record<string, string> = {
  parse: "读取材料",
  review: "核对材料",
  knowledge: "整理项目面经",
  generate: "准备回答",
  check: "校对内容",
  export: "整理报告",
  done: "报告已完成",
};
export function Status({ value }: { value: string }) {
  return (
    <Tag
      tone={
        [
          "delivered",
          "ready",
          "completed",
          "succeeded",
          "done",
          "resolved",
          "paid",
          "test_paid",
          "active",
        ].includes(value)
          ? "green"
          : ["failed", "cancelled", "unavailable"].includes(value)
            ? "red"
            : [
                  "needs_input",
                  "refunding",
                  "requested",
                  "running",
                  "processing",
                ].includes(value)
              ? "orange"
              : "neutral"
      }
    >
      {statusText[value] || value}
    </Tag>
  );
}
export function fmt(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Sparkles size={26} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function External({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link">
      {children}
      <ArrowUpRight size={14} />
    </a>
  );
}
