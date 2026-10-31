"use client";
import { useState } from "react";
export default function SandboxPayment({
  initialOrderId,
}: {
  initialOrderId: string;
}) {
  const [orderId, setOrderId] = useState(initialOrderId),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(
      "这是支付宝沙箱体验，测试金额 ¥0.01，不会扣除真实资金。",
    );
  async function run(action: "create" | "query") {
    setBusy(true);
    try {
      const response = await fetch("/api/payments/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, orderId }),
      });
      const data = (await response.json()) as {
        error?: string;
        orderId: string;
        paymentHtml: string;
        message: string;
      };
      if (!response.ok)
        throw new Error(data.error || "暂时无法操作，请稍后重试");
      if (action === "create") {
        setOrderId(data.orderId);
        history.replaceState(
          null,
          "",
          "/payments/sandbox?order=" + encodeURIComponent(data.orderId),
        );
        const container = document.createElement("div");
        container.hidden = true;
        container.innerHTML = data.paymentHtml;
        document.body.appendChild(container);
        const form = container.querySelector("form");
        if (!form) {
          container.remove();
          throw new Error("沙箱支付表单不可用");
        }
        form.submit();
      } else setMessage(data.message);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main style={{ maxWidth: 640, margin: "12vh auto", padding: 32 }}>
      <p className="eyebrow">ALIPAY SANDBOX</p>
      <h1>沙箱付款体验</h1>
      <p>
        仅限本地开发环境。点击按钮进入沙箱收银台，使用沙箱买家账号登录，或使用
        Android 沙箱支付宝扫码付款。
      </p>
      <p role="status">{message}</p>
      <button
        className="button"
        disabled={busy}
        onClick={() => void run("create")}
      >
        {busy ? "正在处理…" : "进入沙箱收银台 · ¥0.01"}
      </button>
      {orderId && (
        <button
          className="button"
          disabled={busy}
          onClick={() => void run("query")}
        >
          我已完成沙箱付款，核对结果
        </button>
      )}
      <p>返回本页不代表付款成功，付款状态仅以服务端向支付宝查询的结果为准。</p>
      <a href="/studio">返回面试研习室</a>
    </main>
  );
}
