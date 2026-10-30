import { approveAlipayRefund } from "./payments";
import { Store, now } from "./store";
import type { Order, Job, Refund } from "./types";
import { usageJobDataSql } from "./usage";
export async function refundUnavailableKnowledge(
  store: Store,
  order: Order,
  job: Job & { leaseToken?: string },
  version: number,
) {
  const test = order.testMode && order.paymentStatus === "test_paid";
  const alipay =
    !test &&
    (await store.first<{ id: string }>(
      "SELECT id FROM payment_intents WHERE order_id=?",
      order.id,
    ));
  const refund: Refund = {
    id: "auto-knowledge-" + order.id,
    orderId: order.id,
    reason: "未找到足以生成该学校及专业面试报告的相关面经，自动退款。",
    status: test ? "test_refunded" : "requested",
    amount: order.amount,
    note: test
      ? "测试订单已自动退回测试支付状态，未发生真实资金收退。"
      : alipay
        ? "已自动登记支付宝原路全额退款，等待渠道确认。"
        : "已自动登记退款，正式退款渠道尚未接通，需运营者核对原路退款。",
    createdAt: now(),
  };
  const guard =
    "id=? AND material_version=? AND payment_status=? AND status NOT IN ('refunding','refunded','cancelled','delivered') AND EXISTS(SELECT 1 FROM jobs WHERE jobs.id=? AND jobs.status='running' AND json_extract(jobs.data,'$.leaseToken')=?)";
  const params = [
    order.id,
    version,
    order.paymentStatus,
    job.id,
    job.leaseToken,
  ];
  const results = await store.db.batch([
    store.db
      .prepare(
        `INSERT OR IGNORE INTO refunds(id,order_id,status,data) SELECT ?,id,?,? FROM orders WHERE ${guard}`,
      )
      .bind(refund.id, refund.status, JSON.stringify(refund), ...params),
    store.db
      .prepare(
        `UPDATE orders SET status=?,payment_status=? WHERE ${guard} AND EXISTS(SELECT 1 FROM refunds WHERE id=?)`,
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
        `UPDATE jobs SET status='cancelled',data=${usageJobDataSql} WHERE id=? AND status='running' AND json_extract(data,'$.leaseToken')=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status IN ('refunded','refunding')) AND EXISTS(SELECT 1 FROM refunds WHERE id=?)`,
      )
      .bind(
        JSON.stringify({ ...job, status: "cancelled", updatedAt: now() }),
        job.id,
        job.leaseToken,
        order.id,
        refund.id,
      ),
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
  if (results[1].meta.changes) {
    await store.audit(order.userId, "auto_refund_knowledge", order.id);
    if (alipay) await approveAlipayRefund(store, refund);
  }
  return Boolean(results[1].meta.changes);
}
