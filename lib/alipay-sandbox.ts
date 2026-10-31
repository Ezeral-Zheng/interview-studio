import {
  alipayConfig,
  alipayRequest,
  cents,
  checkoutUrl,
  yuan,
} from "./alipay";
import { ApiError } from "./core";
import { Store, uid, now } from "./store";

const cookieName = "alipay_sandbox_session";
const ddl = `CREATE TABLE IF NOT EXISTS alipay_sandbox_orders (
  id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL, created_at TEXT NOT NULL
)`;
function localSandbox(store: Store, request: Request) {
  const url = new URL(request.url);
  if (
    store.env.ALIPAY_ENV !== "sandbox" ||
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new ApiError(404, "NOT_FOUND", "页面不存在");
  if (request.method !== "POST" || request.headers.get("Origin") !== url.origin)
    throw new ApiError(403, "ORIGIN_REQUIRED", "请从本地沙箱体验页发起请求");
}
async function ownerHash(token: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function sandboxPayment(store: Store, request: Request) {
  localSandbox(store, request);
  const input: unknown = await request.json();
  if (!input || typeof input !== "object")
    throw new ApiError(400, "INVALID_INPUT", "操作无效");
  const { action, orderId } = input as { action?: string; orderId?: string };
  const found = (request.headers.get("Cookie") || "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  const token =
    found && /^[a-f0-9]{64}$/.test(found)
      ? found
      : uid().replaceAll("-", "") + uid().replaceAll("-", "");
  const hash = await ownerHash(token);
  await store.run(ddl);
  if (action === "create") {
    // Stable for a browser session while awaiting payment: refresh/retry does not duplicate a charge.
    let order = await store.first<{
      id: string;
      amount_cents: number;
      created_at: string;
    }>(
      "SELECT id,amount_cents,created_at FROM alipay_sandbox_orders WHERE owner_hash=? AND status='pending' AND created_at>? ORDER BY created_at DESC LIMIT 1",
      hash,
      new Date(Date.now() - 30 * 60000).toISOString(),
    );
    if (!order) {
      order = {
        id: "sandbox" + uid().replaceAll("-", ""),
        amount_cents: 1,
        created_at: now(),
      };
      await store.run(
        "INSERT INTO alipay_sandbox_orders(id,owner_hash,amount_cents,status,created_at) VALUES(?,?,?,'pending',?)",
        order.id,
        hash,
        order.amount_cents,
        order.created_at,
      );
    }
    const html = await checkoutUrl(
      store.env,
      order.id,
      order.amount_cents,
      "desktop",
      new Date(Date.parse(order.created_at) + 30 * 60000).toISOString(),
      order.id,
      "/payments/sandbox",
    );
    return Response.json(
      {
        orderId: order.id,
        amount: yuan(order.amount_cents),
        paymentHtml: html,
      },
      {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=3600`,
        },
      },
    );
  }
  if (action !== "query" || typeof orderId !== "string")
    throw new ApiError(400, "INVALID_INPUT", "操作无效");
  const order = await store.first<{
    id: string;
    amount_cents: number;
    status: string;
  }>(
    "SELECT id,amount_cents,status FROM alipay_sandbox_orders WHERE id=? AND owner_hash=?",
    orderId,
    hash,
  );
  if (!order)
    throw new ApiError(404, "NOT_FOUND", "请在创建付款的同一浏览器中核对");
  const data = await alipayRequest(store.env, "alipay.trade.query", {
    out_trade_no: order.id,
  });
  if (data.code === "40004" && data.sub_code === "ACQ.TRADE_NOT_EXIST")
    return Response.json(
      {
        orderId: order.id,
        status: "pending",
        message: "尚未查询到付款，请完成沙箱收银台付款后再核对。",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  const config = alipayConfig(store.env);
  if (
    data.code !== "10000" ||
    data.out_trade_no !== order.id ||
    cents(data.total_amount) !== order.amount_cents ||
    (data.app_id && data.app_id !== config.appId) ||
    (data.seller_id && data.seller_id !== config.sellerId)
  )
    throw new ApiError(
      502,
      "PAYMENT_PROVIDER_INVALID",
      "沙箱付款结果尚未通过核对",
    );
  const status =
    (
      {
        TRADE_SUCCESS: "paid",
        TRADE_FINISHED: "paid",
        WAIT_BUYER_PAY: "pending",
        TRADE_CLOSED: "closed",
      } as Record<string, string>
    )[String(data.trade_status)] || "pending";
  await store.run(
    "UPDATE alipay_sandbox_orders SET status=? WHERE id=? AND owner_hash=?",
    status,
    order.id,
    hash,
  );
  return Response.json(
    {
      orderId: order.id,
      status,
      message:
        status === "paid"
          ? "已通过服务端查询确认这笔沙箱付款。"
          : "尚未确认付款成功。",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
