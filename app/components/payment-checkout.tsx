"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Order, Payment, PublicSettings } from "@/lib/types";
import { shouldPollPayment } from "@/lib/presentation";
import { checkoutIssue } from "@/lib/checkout-policy";
import { api, Button, Notice, post, RequestError, Status, fmt } from "./ui";
export function PaymentCheckout({
  order,
  settings,
  programmeStatus,
  onUpdate,
  onContact,
  onNew,
}: {
  order: Order;
  settings: PublicSettings;
  programmeStatus?: string;
  onUpdate: (order: Order) => void;
  onContact: () => void;
  onNew: () => void;
}) {
  const [payment, setPayment] = useState<Payment | null>(null),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [unavailable, setUnavailable] = useState(false),
    [blockedMaterialVersion, setBlockedMaterialVersion] = useState<
      number | null
    >(null),
    [readError, setReadError] = useState(""),
    [loaded, setLoaded] = useState(false),
    [readAttempt, setReadAttempt] = useState(0),
    [expired, setExpired] = useState(false),
    [syncUntil, setSyncUntil] = useState(0),
    [remaining, setRemaining] = useState(0);
  const lock = useRef(false),
    onUpdateRef = useRef(onUpdate),
    returned = useRef("");
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);
  const methods = settings.paymentMethods || [];
  useEffect(() => {
    const tick = () =>
      setRemaining(Math.max(0, Math.ceil((syncUntil - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [syncUntil]);
  const readPayment = useCallback(
    async (signal: AbortSignal) => {
      try {
        const r = await api<{ order: Order; payment: Payment | null }>(
          `/orders/${order.id}/payment`,
          { signal },
        );
        if (signal.aborted) return null;
        setPayment(r.payment);
        if (r.payment && Date.parse(r.payment.expiresAt) <= Date.now())
          setExpired(true);
        onUpdateRef.current(r.order);
        setReadError("");
        setLoaded(true);
        return r;
      } catch (e) {
        if (!signal.aborted) setReadError((e as Error).message);
        return null;
      }
    },
    [order.id],
  );
  useEffect(() => {
    const controller = new AbortController();
    // Hydrate the remote snapshot; state updates happen after the awaited HTTP response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void readPayment(controller.signal);
    return () => controller.abort();
  }, [readPayment, readAttempt]);
  useEffect(() => {
    if (expired || !shouldPollPayment(order, payment, Date.now())) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      if (
        controller.signal.aborted ||
        !shouldPollPayment(order, payment, Date.now())
      )
        return;
      const result = await readPayment(controller.signal);
      if (
        controller.signal.aborted ||
        (result && !shouldPollPayment(result.order, result.payment, Date.now()))
      )
        return;
      timer = setTimeout(() => void read(), 4000);
    };
    timer = setTimeout(() => void read(), 4000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [order, payment, expired, readPayment, readAttempt]);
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
        ["PROGRAMME_NOT_READY", "PROGRAMME_UNAVAILABLE"].includes(e.code || "")
      )
        setUnavailable(true);
      if (
        e instanceof RequestError &&
        ["MATERIAL_EXPIRED", "CORE_MATERIALS_REQUIRED"].includes(e.code || "")
      ) {
        setBlockedMaterialVersion(order.materialVersion);
        setReadAttempt((attempt) => attempt + 1);
      }
      if (e instanceof RequestError && e.code === "PAYMENT_EXPIRED")
        setExpired(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const sync = async () => {
    setSyncUntil(Date.now() + 20000);
    const r = await post<{ order: Order; payment: Payment | null }>(
      `/orders/${order.id}/payment-sync`,
    );
    setPayment(r.payment);
    onUpdateRef.current(r.order);
  };
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("payment_return") !== "1" || returned.current === order.id)
      return;
    returned.current = order.id;
    void run(sync);
    // One provider query on return; regular polling reads local state only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);
  useEffect(() => {
    if (!payment) return;
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(payment.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [payment]);
  const isExpired = expired;
  const blocked =
    payment && ["closed", "needs_review", "refunded"].includes(payment.status);
  const issue = checkoutIssue(
    order.materials,
    programmeStatus,
    order.productType,
  );
  const ready =
    !issue && !unavailable && blockedMaterialVersion !== order.materialVersion;
  return (
    <>
      <span className="eyebrow">
        {order.productType === "summary"
          ? "PROGRAMME INTERVIEW SUMMARY"
          : "YOUR PERSONAL PLAYBOOK"}
      </span>
      <h3>
        {order.productType === "summary" ? "项目面经汇总" : "单项目面试准备包"}
      </h3>
      <div className="price">
        <small>¥</small>
        {order.amount.toFixed(2)}
        <span>/ 项目</span>
      </div>
      {error && <Notice error>{error}</Notice>}
      {readError && (
        <Notice error>
          付款状态暂未更新：{readError}。已有订单仍保留。
          <button
            className="text-link"
            onClick={() => setReadAttempt((attempt) => attempt + 1)}
          >
            重新加载
          </button>
        </Notice>
      )}
      {!loaded && !readError && (
        <p role="status" className="small-copy">
          正在读取付款状态…
        </p>
      )}
      {payment && (
        <div className="payment-state">
          <Status value={payment.status} />
          <p className="small-copy">
            支付宝付款以确认结果为准。返回本页不代表付款成功。
          </p>
          {payment.status === "pending" && (
            <p className="small-copy">收银台有效至 {fmt(payment.expiresAt)}</p>
          )}
        </div>
      )}
      {isExpired && (
        <Notice>
          收银台已过期。请先核对付款结果；如已扣款或状态不明，请联系客服。核对前请勿重复付款。
        </Notice>
      )}
      {payment?.status === "needs_review" && (
        <Notice>付款结果需要核对，请联系客服；确认前请勿重复付款。</Notice>
      )}
      {!payment && !methods.length && (
        <Notice>付款暂不可用，请稍后重试或联系客服。</Notice>
      )}
      {!blocked && !isExpired && methods.length > 0 && (
        <>
          <label className="checkout-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              我已阅读并同意{" "}
              <a href="/terms" target="_blank" rel="noreferrer">
                服务说明
              </a>{" "}
              和{" "}
              <a href="/privacy" target="_blank" rel="noreferrer">
                隐私说明
              </a>
              {order.productType === "summary"
                ? "，确认购买所选项目的面经汇总。"
                : "，确认目标项目和材料。"}
            </span>
          </label>
          {settings.alipayEnvironment === "sandbox" && (
            <Notice>
              当前为测试付款，请使用支付宝测试账户，不会扣除真实款项。
            </Notice>
          )}
          {issue && <Notice error>{issue.message}</Notice>}
          {!issue && unavailable && (
            <Notice error>
              该项目暂时无法接单，请联系客服或选择其他项目。
            </Notice>
          )}
          {methods.includes("alipay") &&
            settings.alipayConfigured &&
            !order.fictional && (
              <Button
                className="full-width"
                disabled={!loaded || busy || !consent || !ready}
                onClick={() =>
                  void run(async () => {
                    const r = await post<{ order: Order; payment: Payment }>(
                      `/orders/${order.id}/pay`,
                      {
                        provider: "alipay",
                        device: matchMedia("(max-width: 700px)").matches
                          ? "mobile"
                          : "desktop",
                        idempotencyKey: "alipay-" + order.id,
                      },
                    );
                    setPayment(r.payment);
                    onUpdateRef.current(r.order);
                    if (
                      r.payment.status === "pending" &&
                      Date.parse(r.payment.expiresAt) > Date.now() &&
                      r.payment.paymentHtml
                    ) {
                      const container = document.createElement("div");
                      container.hidden = true;
                      container.innerHTML = r.payment.paymentHtml;
                      document.body.appendChild(container);
                      const form = container.querySelector("form");
                      if (!form) {
                        container.remove();
                        throw new Error("支付表单暂不可用，请重试");
                      }
                      form.submit();
                    }
                  })
                }
              >
                {busy
                  ? "正在确认…"
                  : settings.alipayEnvironment === "sandbox"
                    ? "前往支付宝测试付款"
                    : payment?.status === "pending"
                      ? "继续前往支付宝"
                      : order.productType === "summary"
                        ? "支付宝付款，获取面经汇总"
                        : "支付宝付款，开始准备"}
              </Button>
            )}
          {methods.includes("test") && !payment && (
            <Button
              className="full-width"
              variant={methods.includes("alipay") ? "secondary" : "primary"}
              disabled={!loaded || busy || !consent || !ready}
              onClick={() =>
                void run(async () => {
                  const r = await post<{ order: Order }>(
                    `/orders/${order.id}/pay`,
                    { provider: "test", idempotencyKey: "test-" + order.id },
                  );
                  onUpdateRef.current(r.order);
                })
              }
            >
              {order.productType === "summary"
                ? "测试获取面经汇总（不扣款）"
                : order.fictional
                  ? "测试生成（不扣款）"
                  : "测试解析材料（不扣款）"}
            </Button>
          )}
        </>
      )}
      {payment && payment.status !== "refunded" && (
        <Button
          variant="secondary"
          className="full-width"
          disabled={busy || remaining > 0}
          onClick={() => void run(sync)}
        >
          {remaining > 0 ? `${remaining} 秒后可再核对` : "我已付款，核对结果"}
        </Button>
      )}
      {(isExpired || blocked) && (
        <Button variant="ghost" onClick={onNew}>
          新建准备
        </Button>
      )}
      <button className="text-link mt" onClick={onContact}>
        联系与退款说明
      </button>
      <p className="checkout-hint">
        {order.productType === "summary"
          ? "付款确认后整理并交付该项目的历史题目、考察意图和来源链接。无需上传材料，不含个人定制回答。"
          : "付款后先解析材料，待你核对正文后再生成报告。"}
        历史面经不保证覆盖本次问题，也不保证录取结果。
      </p>
    </>
  );
}
