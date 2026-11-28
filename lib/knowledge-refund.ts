import { approveAlipayRefund } from "./payments";
import { Store, now } from "./store";
import type { Order, Job, Refund, Programme } from "./types";
import {
  isProgrammeUnavailable,
  programmeUnavailableMessage,
} from "./programme-availability";
export async function refundUnavailableKnowledge(
  store: Store,
  order: Order,
  job: (Job & { leaseToken?: string }) | undefined,
  version: number,
  unavailableProgramme?: Programme,
) {
  const test = order.testMode && order.paymentStatus === "test_paid";
  const alipay =
    !test &&
    (await store.first<{ id: string }>(
      "SELECT id FROM payment_intents WHERE order_id=?",
      order.id,
    ));
  const existingRefund = unavailableProgramme
    ? order.refunds?.find(
        (r) =>
          ["requested", "processing", "failed"].includes(r.status) &&
          r.amount === order.amount,
      )
    : undefined;
  const refund: Refund = {
    id: existingRefund?.id || "auto-knowledge-" + order.id,
    orderId: order.id,
    reason: unavailableProgramme
      ? programmeUnavailableMessage() + "本订单已发起全额退款。"
      : "未找到足以生成该学校及专业面试报告的相关面经，自动退款。",
    status: test
      ? "test_refunded"
      : existingRefund?.status === "processing"
        ? "processing"
        : "requested",
    amount: order.amount,
    note: test
      ? "测试订单已自动退回测试支付状态，未发生真实资金收退。"
      : alipay
        ? "已自动登记支付宝原路全额退款，等待渠道确认。"
        : "已自动登记退款，正式退款渠道尚未接通，需运营者核对原路退款。",
    createdAt: existingRefund?.createdAt || now(),
  };
  if (existingRefund && !existingRefund.reason.includes(refund.reason))
    refund.reason = existingRefund.reason + "\n" + refund.reason;
  const guard =
    "id=? AND material_version=? AND payment_status=? AND status NOT IN ('refunded','cancelled','delivered') AND " +
    (unavailableProgramme
      ? "EXISTS(SELECT 1 FROM programmes WHERE programmes.id=json_extract(orders.data,'$.programmeId') AND programmes.id=? AND json_extract(programmes.data,'$.unavailability.checkedAt')=?)"
      : "status!='refunding' AND EXISTS(SELECT 1 FROM jobs WHERE jobs.id=? AND jobs.status='running' AND json_extract(jobs.data,'$.leaseToken')=?)");
  const params = [
    order.id,
    version,
    order.paymentStatus,
    ...(unavailableProgramme
      ? [
          unavailableProgramme.id,
          unavailableProgramme.unavailability?.checkedAt || "",
        ]
      : [job?.id, job?.leaseToken]),
  ];
  const results = await store.db.batch([
    store.db
      .prepare(
        `INSERT OR IGNORE INTO refunds(id,order_id,status,data) SELECT ?,id,?,? FROM orders WHERE ${guard}`,
      )
      .bind(refund.id, refund.status, JSON.stringify(refund), ...params),
    store.db
      .prepare(
        `UPDATE refunds SET status=?,data=? WHERE id=? AND status IN ('requested','processing','failed') AND EXISTS(SELECT 1 FROM orders WHERE ${guard})`,
      )
      .bind(refund.status, JSON.stringify(refund), refund.id, ...params),
    store.db
      .prepare(
        `UPDATE orders SET status=?,payment_status=? WHERE ${guard} AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status IN ('requested','processing','failed','test_refunded'))`,
      )
      .bind(
        test ? "refunded" : "refunding",
        test ? "test_refunded" : order.paymentStatus,
        ...params,
        refund.id,
      ),
    store.db
      .prepare(
        "UPDATE payment_events SET status='test_refunded' WHERE order_id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status='refunded' AND payment_status='test_refunded') AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='test_refunded')",
      )
      .bind(order.id, order.id, refund.id),
    store.db
      .prepare(
        "UPDATE jobs SET status='cancelled',data=json_set(data,'$.status','cancelled','$.updatedAt',?) WHERE order_id=? AND version=? AND status!='done' AND EXISTS(SELECT 1 FROM orders WHERE id=? AND material_version=? AND status IN ('refunded','refunding')) AND EXISTS(SELECT 1 FROM refunds WHERE id=?)",
      )
      .bind(now(), order.id, version, order.id, version, refund.id),
    ...(alipay
      ? [
          store.db
            .prepare(
              "UPDATE payment_intents SET refund_id=COALESCE(refund_id,?),refund_request_no=COALESCE(refund_request_no,?),refund_status=COALESCE(refund_status,'failed') WHERE order_id=? AND status='paid' AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='requested') AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status='refunding')",
            )
            .bind(
              refund.id,
              "refund-" + alipay.id,
              order.id,
              refund.id,
              order.id,
            ),
        ]
      : []),
  ]);
  if (results[2].meta.changes) {
    await store.audit(order.userId, "auto_refund_knowledge", order.id);
    if (alipay) await approveAlipayRefund(store, refund);
  }
  return Boolean(results[2].meta.changes);
}

export async function refundUnavailableProgrammeOrders(
  store: Store,
  programme: Programme,
) {
  if (!isProgrammeUnavailable(programme)) return;
  const rows = await store.all<{ id: string }>(
    "SELECT id FROM orders WHERE json_extract(data,'$.programmeId')=? AND payment_status IN ('paid','test_paid') AND status NOT IN ('delivered','refunded','cancelled')",
    programme.id,
  );
  for (const row of rows) {
    try {
      const order = await store.order(row.id);
      await refundUnavailableKnowledge(
        store,
        order,
        undefined,
        order.materialVersion,
        programme,
      );
    } catch {
      // The programme marker is durable; maintenance retries missed orders. A
      // channel/CAS failure for one order must not prevent the others refunding.
      await store.audit("system", "auto_refund_retry_needed", row.id);
    }
  }
}

export async function retryUnavailableProgrammeRefunds(store: Store) {
  const programmes = await store.all<{ data: string }>(
    "SELECT data FROM programmes WHERE json_extract(data,'$.unavailability') IS NOT NULL AND EXISTS(SELECT 1 FROM orders WHERE json_extract(orders.data,'$.programmeId')=programmes.id AND orders.payment_status IN ('paid','test_paid') AND orders.status NOT IN ('delivered','refunded','cancelled')) LIMIT 20",
  );
  for (const row of programmes)
    await refundUnavailableProgrammeOrders(store, JSON.parse(row.data));
  return { checked: programmes.length };
}
