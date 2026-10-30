import { ApiError } from "./core";
import { now, uid, type Store } from "./store";
import { processOrder } from "./process";
export type WorkLease = { orderId: string; version: number; token: string };
// Include this statement in the same D1 batch that confirms payment.
export function enqueueStatement(store: Store, orderId: string) {
  return store.db
    .prepare(
      "INSERT OR IGNORE INTO work_queue(order_id,input_version,updated_at) SELECT id,material_version,? FROM orders WHERE id=? AND payment_status IN ('paid','test_paid') AND status NOT IN ('cancelled','refunding','refunded')",
    )
    .bind(now(), orderId);
}
// Commit explicit refund rejection and its restored work together, even before a job exists.
export function resumeRejectedRefundStatement(
  store: Store,
  orderId: string,
  version: number,
  refundId: string,
  rejectionDecisionId: string,
) {
  return store.db
    .prepare(
      "INSERT INTO work_queue(order_id,input_version,status,next_run_at,lease_token,lease_until,updated_at) SELECT id,material_version,'pending',0,NULL,0,? FROM orders WHERE id=? AND material_version=? AND payment_status IN ('paid','test_paid') AND status='paid' AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND order_id=orders.id AND status='rejected' AND json_extract(refunds.data,'$.rejectionDecisionId')=?) AND NOT EXISTS(SELECT 1 FROM reports WHERE order_id=orders.id AND version=orders.material_version) AND NOT EXISTS(SELECT 1 FROM jobs WHERE order_id=orders.id AND version=orders.material_version AND (status NOT IN ('pending','failed','needs_input') OR COALESCE(json_extract(data,'$.attempts'),0)>=3)) ON CONFLICT(order_id,input_version) DO UPDATE SET status='pending',next_run_at=0,lease_token=NULL,lease_until=0,error_code=NULL,updated_at=excluded.updated_at WHERE work_queue.status!='done'",
    )
    .bind(now(), orderId, version, refundId, rejectionDecisionId);
}
export async function enqueueWork(store: Store, orderId: string) {
  await enqueueStatement(store, orderId).run();
  // Explicit resume only; a rejected refund may restore its cancelled outbox when the job is resumable.
  await store.run(
    "UPDATE work_queue SET status='pending',next_run_at=0,error_code=NULL,updated_at=? WHERE order_id=? AND input_version=(SELECT material_version FROM orders WHERE id=?) AND status IN ('blocked','cancelled') AND EXISTS(SELECT 1 FROM jobs WHERE order_id=work_queue.order_id AND version=work_queue.input_version AND status IN ('pending','failed','needs_input') AND COALESCE(json_extract(data,'$.attempts'),0)<3) AND EXISTS(SELECT 1 FROM orders WHERE id=work_queue.order_id AND payment_status IN ('paid','test_paid') AND status NOT IN ('refunding','refunded','cancelled'))",
    now(),
    orderId,
    orderId,
  );
}
export async function assertWorkLease(store: Store, lease: WorkLease) {
  if (
    !(await store.first(
      "SELECT order_id FROM work_queue WHERE order_id=? AND input_version=? AND status='running' AND lease_token=? AND lease_until>?",
      lease.orderId,
      lease.version,
      lease.token,
      Date.now(),
    ))
  )
    throw new ApiError(
      409,
      "LEASE_LOST",
      "任务处理租约已过期，本次结果不会发布",
    );
}
export async function recoverWork(store: Store, limit = 20) {
  await store.run(
    "UPDATE jobs SET status='failed',data=json_set(data,'$.status','failed','$.errorCode','RETRY_BUDGET','$.error','任务中断且已达到三次尝试上限，请运营者核查','$.leaseExpiresAt',0) WHERE status='running' AND COALESCE(json_extract(data,'$.leaseExpiresAt'),0)<=? AND COALESCE(json_extract(data,'$.attempts'),0)>=3",
    Date.now(),
  );
  await store.run(
    "UPDATE orders SET status='failed' WHERE status='processing' AND EXISTS(SELECT 1 FROM jobs WHERE jobs.order_id=orders.id AND jobs.version=orders.material_version AND jobs.status='failed' AND json_extract(jobs.data,'$.errorCode')='RETRY_BUDGET')",
  );
  const rows = await store.all<{ id: string }>(
    "SELECT orders.id FROM orders LEFT JOIN jobs ON jobs.order_id=orders.id AND jobs.version=orders.material_version WHERE payment_status IN ('paid','test_paid') AND orders.status IN ('paid','processing') AND (jobs.id IS NULL OR (jobs.status IN ('pending','running') AND COALESCE(json_extract(jobs.data,'$.attempts'),0)<3)) ORDER BY orders.rowid LIMIT ?",
    limit,
  );
  for (const row of rows) await enqueueStatement(store, row.id).run();
  await store.run(
    "UPDATE work_queue SET status='cancelled',lease_token=NULL,lease_until=0,updated_at=? WHERE status IN ('pending','running','blocked') AND NOT EXISTS(SELECT 1 FROM orders WHERE id=work_queue.order_id AND material_version=work_queue.input_version AND payment_status IN ('paid','test_paid') AND status NOT IN ('cancelled','refunding','refunded'))",
    now(),
  );
}
export async function drainWorkQueue(store: Store, limit = 3) {
  const counts = { claimed: 0, done: 0, deferred: 0, blocked: 0 };
  const rows = await store.all<{ order_id: string; input_version: number }>(
    "SELECT order_id,input_version FROM work_queue WHERE (status='pending' AND next_run_at<=?) OR (status='running' AND lease_until<=?) ORDER BY next_run_at LIMIT ?",
    Date.now(),
    Date.now(),
    Math.min(Math.max(limit, 1), 10),
  );
  for (const row of rows) {
    const token = uid(),
      lease: WorkLease = {
        orderId: row.order_id,
        version: row.input_version,
        token,
      };
    const claimed = await store.run(
      "UPDATE work_queue SET status='running',lease_token=?,lease_until=?,updated_at=? WHERE order_id=? AND input_version=? AND ((status='pending' AND next_run_at<=?) OR (status='running' AND lease_until<=?)) AND EXISTS(SELECT 1 FROM orders WHERE id=work_queue.order_id AND material_version=work_queue.input_version AND payment_status IN ('paid','test_paid') AND status NOT IN ('refunding','refunded','cancelled'))",
      token,
      Date.now() + 600000,
      now(),
      row.order_id,
      row.input_version,
      Date.now(),
      Date.now(),
    );
    if (!claimed.meta.changes) continue;
    counts.claimed++;
    let status = "blocked",
      next = 0,
      code: string | null = null;
    try {
      await processOrder(store, row.order_id, lease);
      const order = await store.order(row.order_id);
      code = order.job?.errorCode || null;
      if (
        order.materialVersion !== row.input_version ||
        ["refunding", "refunded", "cancelled"].includes(order.status)
      )
        status = "cancelled";
      else if (order.job?.status === "done") {
        status = "done";
        counts.done++;
      } else if (
        (order.job?.status === "pending" || order.job?.status === "running") &&
        order.job.attempts < 3
      ) {
        status = "pending";
        next = Math.max(
          Date.now() + 1000,
          order.job.nextRunAt ||
            Number((order.job as { leaseExpiresAt?: number }).leaseExpiresAt) ||
            0,
        );
        counts.deferred++;
      }
      // Genuine failures require explicit owner/admin retry, bounded by the job attempt budget.
      else counts.blocked++;
    } catch (error) {
      code = error instanceof ApiError ? error.code : "WORK_FAILED";
      counts.blocked++;
    }
    await store.run(
      "UPDATE work_queue SET status=?,next_run_at=?,lease_token=NULL,lease_until=0,error_code=?,failures=failures+?,updated_at=? WHERE order_id=? AND input_version=? AND status='running' AND lease_token=? AND lease_until>?",
      status,
      next,
      code,
      status === "blocked" ? 1 : 0,
      now(),
      row.order_id,
      row.input_version,
      token,
      Date.now(),
    );
  }
  return counts;
}
