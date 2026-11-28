"use client";
import { useEffect, useRef, useState } from "react";
import type { PublicSettings, User } from "@/lib/types";
import { Button, Modal, Notice, post, RequestError } from "./ui";
export function EmailLogin({
  settings,
  onClose,
  onSuccess,
}: {
  settings: PublicSettings;
  onClose: () => void;
  onSuccess: (user: User) => Promise<void> | void;
}) {
  const [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [devCode, setDevCode] = useState(""),
    [until, setUntil] = useState(0),
    [seconds, setSeconds] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until]);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
      if (
        e instanceof RequestError &&
        (e.retryAfter || e.code === "AUTH_COOLDOWN")
      )
        setUntil(Date.now() + (e.retryAfter || 60) * 1000);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal title="邮箱登录" onClose={onClose} error={error}>
      <p className="small-copy">
        使用同一个邮箱找回订单与报告。验证码有效期为 10 分钟。
      </p>
      {!settings.emailDeliveryConfigured && !settings.localEmailPreview && (
        <Notice error>邮箱登录暂不可用，请稍后重试或联系客服。</Notice>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const result = await post<{ user: User }>("/auth/verify", {
              email: email.trim(),
              code: code.trim(),
            });
            await onSuccess(result.user);
          });
        }}
        aria-busy={busy}
      >
        <label className="field">
          邮箱
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            disabled={busy}
            onChange={(e) => {
              setEmail(e.target.value);
              setSent(false);
              setCode("");
              setDevCode("");
            }}
          />
        </label>
        <div className="login-code-row">
          <label className="field">
            验证码
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={
              busy ||
              seconds > 0 ||
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
              (!settings.emailDeliveryConfigured && !settings.localEmailPreview)
            }
            onClick={() =>
              void run(async () => {
                const r = await post<{
                  ok: boolean;
                  retryAfter: number;
                  devCode?: string;
                }>("/auth/code", { email: email.trim() });
                setSent(true);
                setDevCode(r.devCode || "");
                setUntil(Date.now() + r.retryAfter * 1000);
              })
            }
          >
            {seconds > 0
              ? `${seconds} 秒后重发`
              : sent
                ? "重新发送"
                : "发送验证码"}
          </Button>
        </div>
        {sent && (
          <p role="status" className="small-copy">
            {devCode
              ? "已生成本地预览验证码，不会发送邮件。"
              : "验证码已发送，请查看收件箱和垃圾邮件。"}
          </p>
        )}
        {devCode && (
          <Notice>
            本地开发邮件预览验证码：<strong>{devCode}</strong>（仅此本地环境）
          </Notice>
        )}
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose}>
            稍后登录
          </Button>
          <Button
            type="submit"
            disabled={busy || code.length !== 6 || !email.trim()}
          >
            {busy ? "正在验证…" : "登录并继续"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
