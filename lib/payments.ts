import { enqueueStatement } from "./work-queue";
import { assertCheckoutEligibility, checkoutEligibilitySql } from "./checkout";
import { ApiError } from "./core";
import { isProgrammeUnavailable } from "./programme-availability";
import { Store, uid, now } from "./store";
import type { Order, Payment, Refund } from "./types";
import {
  alipayConfig,
  alipayRequest,
  cents,
  checkoutUrl,
  notificationFields,
  yuan,
} from "./alipay";
export type PaymentIntent = {
  id: string;
  order_id: string;
  user_id: string;
  provider: "alipay";
  trade_no: string;
  provider_trade_no: string | null;
  idempotency_key: string;
  amount_cents: number;
  currency: "CNY";
  app_id: string;
  seller_id: string;
  status: Payment["status"];
  redirect_url: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
  sync_after: number;
  refund_request_no: string | null;
  refund_id: string | null;
  refund_status: string | null;
  refund_lease_token: string | null;
  refund_lease_until: number;
};
const invalid = () =>
  new ApiError(
    502,
    "PAYMENT_PROVIDER_INVALID",
    "支付渠道响应未通过验证，请稍后核对",
  );
export function publicPayment(p: PaymentIntent): Payment {
  return {
    id: p.id,
    provider: "alipay",
    status: p.status,
    amount: p.amount_cents / 100,
    currency: "CNY",
    ...(p.status === "pending" ? { paymentHtml: p.redirect_url } : {}),
    expiresAt: p.expires_at,
    ...(p.refund_status ? { refundStatus: p.refund_status } : {}),
  };
}
export async function paymentForOrder(store: Store, orderId: string) {
  const p = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    orderId,
  );
  return p ? publicPayment(p) : null;
}
export async function assertNoLivePayment(store: Store, orderId: string) {
  if (
    await store.first(
      "SELECT id FROM payment_intents WHERE order_id=?",
      orderId,
    )
  )
    throw new ApiError(
      409,
      "PAYMENT_MODE_CONFLICT",
      "已有支付宝支付账目，不能切换为测试付款",
    );
}
export async function createAlipayPayment(
  store: Store,
  order: Order,
  input: Record<string, unknown>,
) {
  alipayConfig(store.env);
  if (
    typeof input.idempotencyKey !== "string" ||
    !input.idempotencyKey.trim() ||
    input.idempotencyKey.length > 160
  )
    throw new ApiError(
      400,
      "INVALID_INPUT",
      "支付幂等键不能为空且不能超过160字符",
    );
  if (input.device !== "desktop" && input.device !== "mobile")
    throw new ApiError(
      400,
      "INVALID_PAYMENT_DEVICE",
      "请选择 desktop 或 mobile 收银台",
    );
  if (
    order.paymentStatus.startsWith("test_") ||
    (await store.first(
      "SELECT id FROM payment_events WHERE order_id=?",
      order.id,
    ))
  )
    throw new ApiError(
      409,
      "PAYMENT_MODE_CONFLICT",
      "测试付款订单不能切换为真实付款",
    );
  const reused = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE user_id=? AND idempotency_key=?",
    order.userId,
    input.idempotencyKey,
  );
  if (reused && reused.order_id !== order.id)
    throw new ApiError(409, "PAYMENT_KEY_REUSED", "该支付幂等键已用于其他订单");
  const existing = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    order.id,
  );
  if (existing) {
    if (
      existing.status === "pending" &&
      Date.parse(existing.expires_at) <= Date.now()
    )
      throw new ApiError(
        409,
        "PAYMENT_EXPIRED",
        "收银台已过期，请先同步支付状态并联系运营者核对",
      );
    if (existing.status === "pending")
      await assertCheckoutEligibility(store, order);
    return {
      order: await store.order(order.id),
      payment: publicPayment(existing),
    };
  }
  if (order.fictional)
    throw new ApiError(
      409,
      "FICTIONAL_PAYMENT_FORBIDDEN",
      "虚构样例仅支持无资金流转的测试付款",
    );
  if (order.paymentStatus !== "unpaid" || order.status !== "draft")
    throw new ApiError(409, "PAYMENT_STATE_CONFLICT", "当前订单不可发起付款");
  const programme = await assertCheckoutEligibility(store, order);
  if (
    order.productType !== "summary" &&
    !(await store.settings()).providerConfigured
  )
    throw new ApiError(
      503,
      "SERVICE_UNCONFIGURED",
      "报告生成服务尚未配置，暂不能收款",
    );
  if (programme.status !== "ready" && !store.env.TIKHUB_API_KEY)
    throw new ApiError(
      503,
      "KNOWLEDGE_UNCONFIGURED",
      "目标专业资料采集尚未配置，暂不能收款",
    );
  const amount = cents(order.amount),
    config = alipayConfig(store.env),
    id = "pay" + uid().replaceAll("-", "");
  const at = now(),
    expires = new Date(
      Math.floor((Date.now() + 30 * 60000) / 1000) * 1000,
    ).toISOString(),
    redirect = await checkoutUrl(
      store.env,
      id,
      amount,
      input.device,
      expires,
      order.id,
    );
  await store.db.batch([
    store.db
      .prepare(
        `INSERT OR IGNORE INTO payment_intents(id,order_id,user_id,provider,trade_no,idempotency_key,amount_cents,currency,app_id,seller_id,status,redirect_url,expires_at,created_at,updated_at) SELECT ?,id,user_id,'alipay',?,?,?,'CNY',?,?,'pending',?,?,?,? FROM orders WHERE id=? AND payment_status='unpaid' AND status='draft' AND material_version=? AND json_extract(data,'$.fictional')=0 AND ${checkoutEligibilitySql} AND NOT EXISTS(SELECT 1 FROM payment_events WHERE order_id=orders.id)`,
      )
      .bind(
        id,
        id,
        input.idempotencyKey,
        amount,
        config.appId,
        config.sellerId,
        redirect,
        expires,
        at,
        at,
        order.id,
        order.materialVersion,
      ),
    store.db
      .prepare(
        "UPDATE orders SET data=json_set(data,'$.testMode',json('false')) WHERE id=? AND EXISTS(SELECT 1 FROM payment_intents WHERE order_id=orders.id)",
      )
      .bind(order.id),
  ]);
  const saved = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    order.id,
  );
  if (!saved) {
    await assertCheckoutEligibility(store, await store.order(order.id));
    throw new ApiError(
      409,
      "PAYMENT_STATE_CONFLICT",
      "订单状态已变化，请刷新后重试",
    );
  }
  return { order: await store.order(order.id), payment: publicPayment(saved) };
}
function matchMerchant(
  store: Store,
  intent: PaymentIntent,
  data: Record<string, unknown>,
  required = false,
) {
  const config = alipayConfig(store.env);
  if (
    intent.app_id !== config.appId ||
    intent.seller_id !== config.sellerId ||
    intent.currency !== "CNY" ||
    (required &&
      (data.app_id !== config.appId || data.seller_id !== config.sellerId)) ||
    (data.app_id !== undefined && data.app_id !== config.appId) ||
    (data.seller_id !== undefined && data.seller_id !== config.sellerId) ||
    (data.currency !== undefined && data.currency !== "CNY") ||
    (data.trans_currency !== undefined && data.trans_currency !== "CNY")
  )
    throw invalid();
}
function matchTrade(
  intent: PaymentIntent,
  data: Record<string, unknown>,
  amountField: string,
) {
  let providerAmount: number;
  try {
    providerAmount = cents(data[amountField]);
  } catch {
    throw invalid();
  }
  if (
    data.out_trade_no !== intent.trade_no ||
    providerAmount !== intent.amount_cents ||
    (intent.provider_trade_no &&
      data.trade_no !== undefined &&
      data.trade_no !== intent.provider_trade_no)
  )
    throw invalid();
}
async function recordTrade(
  store: Store,
  p: PaymentIntent,
  data: Record<string, unknown>,
  event: string,
) {
  const status = String(data.trade_status || "");
  if (
    ![
      "TRADE_SUCCESS",
      "TRADE_FINISHED",
      "WAIT_BUYER_PAY",
      "TRADE_CLOSED",
    ].includes(status)
  )
    return false; // Unknown provider state remains pending; never claim success.
  const success =
    (status === "TRADE_SUCCESS" || status === "TRADE_FINISHED") &&
    !data.out_biz_no &&
    !data.gmt_refund &&
    !data.refund_fee;
  const at = now();
  const statements = [
    store.db
      .prepare(
        "INSERT OR IGNORE INTO provider_events(provider,event_id,intent_id,status,created_at) VALUES('alipay',?,?,?,?)",
      )
      .bind(event, p.id, status, at),
    store.db
      .prepare(
        `UPDATE payment_intents SET status=CASE WHEN status='refunded' THEN status WHEN ?='TRADE_CLOSED' AND status='paid' THEN 'needs_review' WHEN ?=1 AND (status='closed' OR NOT EXISTS(SELECT 1 FROM orders WHERE id=order_id AND status NOT IN ('cancelled','refunded') AND payment_status IN ('unpaid','paid'))) THEN 'needs_review' WHEN ?=1 AND status='pending' THEN 'paid' WHEN ?='TRADE_CLOSED' AND status='pending' THEN 'closed' ELSE status END, provider_trade_no=COALESCE(provider_trade_no,?),updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM provider_events WHERE provider='alipay' AND event_id=? AND intent_id=payment_intents.id)`,
      )
      .bind(
        status,
        success ? 1 : 0,
        success ? 1 : 0,
        status,
        typeof data.trade_no === "string" ? data.trade_no : null,
        at,
        p.id,
        event,
      ),
    store.db
      .prepare(
        "UPDATE orders SET payment_status='paid',status='paid',data=json_set(data,'$.testMode',json('false'),'$.updatedAt',?) WHERE id=? AND status='draft' AND payment_status='unpaid' AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND status='paid')",
      )
      .bind(at, p.order_id, p.id),
    store.db
      .prepare(
        "UPDATE orders SET status='refunding' WHERE id=? AND payment_status='paid' AND status NOT IN ('cancelled','refunded') AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND status='needs_review')",
      )
      .bind(p.order_id, p.id),
  ];
  statements.push(enqueueStatement(store, p.order_id));
  const result = await store.db.batch(statements);
  if (success) {
    const order = await store.json<Order>("orders", p.order_id);
    if (order) {
      const programme = await store.programme(order.programmeId);
      if (isProgrammeUnavailable(programme)) {
        const { refundUnavailableProgrammeOrders } = await import(
          "./knowledge-refund"
        );
        await refundUnavailableProgrammeOrders(store, programme);
      }
    }
  }
  return Boolean(result[2].meta.changes);
}
export async function receiveAlipayWebhook(store: Store, request: Request) {
  const data = await notificationFields(request, store.env);
  const p = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE provider='alipay' AND trade_no=?",
    data.out_trade_no || "",
  );
  if (!p) throw invalid();
  matchMerchant(store, p, data, true);
  matchTrade(p, data, "total_amount");
  const event = data.notify_id;
  if (!event || event.length > 200) throw invalid();
  const collision = await store.first<{ intent_id: string }>(
    "SELECT intent_id FROM provider_events WHERE provider='alipay' AND event_id=?",
    event,
  );
  if (collision && collision.intent_id !== p.id) throw invalid();
  return {
    orderId: p.order_id,
    confirmed: await recordTrade(store, p, data, event),
  };
}
export async function syncAlipayPayment(store: Store, orderId: string) {
  const p = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    orderId,
  );
  if (!p || p.status !== "pending")
    return { confirmed: false, payment: p ? publicPayment(p) : null };
  matchMerchant(store, p, {});
  const claim = await store.run(
    "UPDATE payment_intents SET sync_after=? WHERE id=? AND status='pending' AND sync_after<=?",
    Date.now() + 20000,
    p.id,
    Date.now(),
  );
  if (!claim.meta.changes)
    return { confirmed: false, payment: publicPayment(p) };
  const data = await alipayRequest(store.env, "alipay.trade.query", {
    out_trade_no: p.trade_no,
  });
  if (data.code === "40004" && data.sub_code === "ACQ.TRADE_NOT_EXIST")
    return { confirmed: false, payment: publicPayment(p) };
  if (data.code !== "10000") throw invalid();
  matchMerchant(store, p, data);
  // Official trade.query does not guarantee app_id/seller_id response fields.
  // The signed request uses the ledger app and configured merchant; any returned
  // merchant fields are still checked above, and exact trade/amount are mandatory.
  matchTrade(p, data, "total_amount");
  const confirmed = await recordTrade(store, p, data, "query-" + uid());
  return { confirmed, payment: await paymentForOrder(store, orderId) };
}
export async function reconcilePendingPayments(store: Store, limit = 25) {
  const rows = await store.all<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE status='pending' AND sync_after<=? ORDER BY created_at LIMIT ?",
    Date.now(),
    Math.min(Math.max(limit, 1), 100),
  );
  let confirmed = 0,
    failed = 0;
  for (const p of rows) {
    try {
      if ((await syncAlipayPayment(store, p.order_id)).confirmed) confirmed++;
    } catch {
      failed++;
    }
  }
  return { checked: rows.length, confirmed, failed };
}
async function refundResult(
  store: Store,
  p: PaymentIntent,
  token: string,
  status: "processing" | "failed" | "refunded",
) {
  const at = now();
  await store.db.batch([
    store.db
      .prepare(
        "UPDATE payment_intents SET status=CASE WHEN ?='refunded' THEN 'refunded' ELSE status END,refund_status=?,refund_lease_until=0,refund_lease_token=NULL,updated_at=? WHERE id=? AND refund_lease_token=?",
      )
      .bind(status, status, at, p.id, token),
    store.db
      .prepare(
        "UPDATE refunds SET status=?,data=json_set(data,'$.status',?,'$.note',?) WHERE id=? AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND refund_status=? AND refund_lease_token IS NULL)",
      )
      .bind(
        status,
        status,
        status === "refunded"
          ? "支付宝原路全额退款已确认"
          : status === "failed"
            ? "退款尚未确认，将复用原退款号重试"
            : "退款处理中，等待渠道确认",
        p.refund_id,
        p.id,
        status,
      ),
    store.db
      .prepare(
        "UPDATE orders SET status=CASE WHEN status='cancelled' THEN status ELSE 'refunded' END,payment_status='refunded',data=json_set(data,'$.testMode',json('false'),'$.updatedAt',?) WHERE id=? AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND status='refunded')",
      )
      .bind(at, p.order_id, p.id),
  ]);
}
async function executeRefund(store: Store, p: PaymentIntent) {
  const token = uid(),
    at = Date.now(),
    previous = p.refund_status;
  const claimed = await store.run(
    "UPDATE payment_intents SET refund_request_no=COALESCE(refund_request_no,?),refund_status='processing',refund_lease_token=?,refund_lease_until=?,updated_at=? WHERE id=? AND status IN ('paid','needs_review') AND refund_id IS NOT NULL AND refund_lease_until<=? AND (refund_status IS NULL OR refund_status IN ('failed','processing')) AND NOT EXISTS(SELECT 1 FROM refunds WHERE id=payment_intents.refund_id AND status NOT IN ('requested','processing','failed'))",
    "refund-" + p.id,
    token,
    at + 30000,
    now(),
    p.id,
    at,
  );
  if (!claimed.meta.changes) return;
  p = (await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE id=?",
    p.id,
  ))!;
  await store.run(
    "UPDATE refunds SET status='processing',data=json_set(data,'$.status','processing') WHERE id=? AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND refund_lease_token=?)",
    p.refund_id,
    p.id,
    token,
  );
  try {
    matchMerchant(store, p, {});
    if (previous !== "processing") {
      const data = await alipayRequest(store.env, "alipay.trade.refund", {
        out_trade_no: p.trade_no,
        refund_amount: yuan(p.amount_cents),
        out_request_no: p.refund_request_no,
      });
      if (data.code !== "10000") throw invalid();
      matchMerchant(store, p, data);
      if (data.out_trade_no !== p.trade_no) throw invalid();
      if (data.fund_change === "Y" || data.refund_fee !== undefined)
        matchTrade(p, data, "refund_fee");
      if (
        data.out_request_no !== undefined &&
        data.out_request_no !== p.refund_request_no
      )
        throw invalid();
      if (data.fund_change === "Y") {
        await refundResult(store, p, token, "refunded");
        return;
      }
    }
    if (previous !== "processing") {
      await refundResult(store, p, token, "processing");
      return; // Let maintenance query after the refund has had time to settle.
    }
    const data = await alipayRequest(
      store.env,
      "alipay.trade.fastpay.refund.query",
      { out_trade_no: p.trade_no, out_request_no: p.refund_request_no },
    );
    if (data.code !== "10000") {
      await refundResult(store, p, token, "failed");
      return;
    }
    matchMerchant(store, p, data);
    matchTrade(p, data, "refund_amount");
    if (data.out_request_no !== p.refund_request_no) throw invalid();
    await refundResult(
      store,
      p,
      token,
      data.refund_status === "REFUND_SUCCESS"
        ? "refunded"
        : previous === "processing" && data.refund_status === undefined
          ? "failed"
          : "processing",
    );
  } catch {
    await refundResult(store, p, token, "failed");
  }
}
export async function approveAlipayRefund(store: Store, refund: Refund) {
  const p = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    refund.orderId,
  );
  if (
    !p ||
    !["paid", "needs_review", "refunded"].includes(p.status) ||
    cents(refund.amount) !== p.amount_cents
  )
    throw new ApiError(
      409,
      "REFUND_STATE_CONFLICT",
      "退款金额或支付宝账目不匹配",
    );
  if (p.refund_id && p.refund_id !== refund.id)
    throw new ApiError(
      409,
      "REFUND_ALREADY_CLAIMED",
      "该订单已锁定另一退款申请",
    );
  // Approval and rejection compete on the current refund row inside one D1
  // transaction. A caller's earlier requested snapshot grants no authority.
  const claim = await store.db.batch([
    store.db
      .prepare(
        "UPDATE payment_intents SET refund_id=COALESCE(refund_id,?),refund_request_no=COALESCE(refund_request_no,?),refund_status=COALESCE(refund_status,'failed') WHERE id=? AND status IN ('paid','needs_review') AND (refund_id IS NULL OR refund_id=?) AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND order_id=payment_intents.order_id AND (status='requested' OR (status IN ('processing','failed') AND payment_intents.refund_id=refunds.id)))",
      )
      .bind(refund.id, "refund-" + p.id, p.id, refund.id, refund.id),
    store.db
      .prepare(
        "UPDATE refunds SET status='processing',data=json_set(data,'$.status','processing') WHERE id=? AND status IN ('requested','processing','failed') AND EXISTS(SELECT 1 FROM payment_intents WHERE id=? AND refund_id=refunds.id AND status IN ('paid','needs_review') AND refund_status IN ('failed','processing'))",
      )
      .bind(refund.id, p.id),
  ]);
  if (!claim[0].meta.changes || !claim[1].meta.changes)
    throw new ApiError(
      409,
      "REFUND_STATE_CONFLICT",
      "退款申请已被其他操作处理，请刷新后核对",
    );
  await executeRefund(store, { ...p, refund_id: refund.id });
  return {
    payment: await paymentForOrder(store, refund.orderId),
    refund: await store.json<Refund>("refunds", refund.id),
  };
}
export async function reconcilePendingRefunds(store: Store, limit = 25) {
  const rows = await store.all<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE refund_id IS NOT NULL AND refund_status IN ('failed','processing') AND refund_lease_until<=? ORDER BY updated_at LIMIT ?",
    Date.now(),
    Math.min(Math.max(limit, 1), 100),
  );
  for (const p of rows) await executeRefund(store, p);
  return { checked: rows.length };
}
export async function paymentExceptions(store: Store) {
  const rows = await store.all<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE status='needs_review' OR refund_status IN ('failed','processing') ORDER BY updated_at DESC LIMIT 100",
  );
  return rows.map((p) => ({
    ...publicPayment(p),
    orderId: p.order_id,
    refundRequestNo: p.refund_request_no,
    updatedAt: p.updated_at,
  }));
}

export async function closeAlipayPayment(store: Store, orderId: string) {
  await syncAlipayPayment(store, orderId);
  const p = await store.first<PaymentIntent>(
    "SELECT * FROM payment_intents WHERE order_id=?",
    orderId,
  );
  if (!p || p.status !== "pending")
    throw new ApiError(409, "PAYMENT_STATE_CONFLICT", "只能关闭未付款交易");
  const data = await alipayRequest(store.env, "alipay.trade.close", {
    out_trade_no: p.trade_no,
  });
  if (data.code !== "10000" || data.out_trade_no !== p.trade_no)
    throw invalid();
  matchMerchant(store, p, data);
  await store.run(
    "UPDATE payment_intents SET status='closed',updated_at=? WHERE id=? AND status='pending'",
    now(),
    p.id,
  );
  return {
    order: await store.order(orderId),
    payment: await paymentForOrder(store, orderId),
  };
}
