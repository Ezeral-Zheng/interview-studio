import { ApiError, assertProcessable } from "./core";
import { now, uid } from "./store";
import type { Store } from "./store";
export function orderTokenBudget(store: Store) {
  const value = Number(store.env.ORDER_TOKEN_BUDGET || 180000);
  return Number.isInteger(value) && value >= 60000 && value <= 2000000
    ? value
    : 180000;
}
export const usageJobDataSql =
  "json_set(?, '$.tokens', (SELECT COALESCE(SUM(actual_tokens),0) FROM usage_calls WHERE job_id=jobs.id), '$.reservedTokens', (SELECT COALESCE(SUM(CASE WHEN actual_tokens IS NULL THEN reserved_tokens ELSE 0 END),0) FROM usage_calls WHERE job_id=jobs.id))";
export async function usageTotals(
  store: Store,
  orderId: string,
  version: number,
) {
  return (await store.first<{
    actual: number;
    reserved: number;
    committed: number;
  }>(
    "SELECT COALESCE(SUM(actual_tokens),0) actual,COALESCE(SUM(CASE WHEN actual_tokens IS NULL THEN reserved_tokens ELSE 0 END),0) reserved,COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) committed FROM usage_calls WHERE order_id=? AND version=?",
    orderId,
    version,
  ))!;
}
async function refreshUsage(store: Store, jobId: string) {
  await store.run(
    "UPDATE jobs SET data=json_set(data,'$.tokens',(SELECT COALESCE(SUM(actual_tokens),0) FROM usage_calls WHERE job_id=jobs.id),'$.reservedTokens',(SELECT COALESCE(SUM(CASE WHEN actual_tokens IS NULL THEN reserved_tokens ELSE 0 END),0) FROM usage_calls WHERE job_id=jobs.id)) WHERE id=?",
    jobId,
  );
}
export async function reserveUsage(
  store: Store,
  jobId: string,
  orderId: string,
  version: number,
  leaseToken: string,
  kind: "generate" | "audit",
  versionBudget = 60000,
) {
  const callId = uid(),
    reservation = kind === "generate" ? 30000 : 15000;
  const result = await store.run(
    "INSERT INTO usage_calls(id,job_id,order_id,version,kind,reserved_tokens,status,created_at) SELECT ?,jobs.id,orders.id,orders.material_version,?,?,'reserved',? FROM orders JOIN jobs ON jobs.order_id=orders.id AND jobs.version=orders.material_version WHERE orders.id=? AND orders.material_version=? AND orders.payment_status IN ('paid','test_paid') AND orders.status NOT IN ('refunding','refunded','cancelled') AND jobs.id=? AND jobs.status='running' AND json_extract(jobs.data,'$.leaseToken')=? AND (SELECT COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) FROM usage_calls WHERE order_id=orders.id AND version=orders.material_version)+?<=? AND (SELECT COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) FROM usage_calls WHERE order_id=orders.id)+?<=? AND COALESCE(json_extract(jobs.data,'$.leaseExpiresAt'),0)>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)",
    callId,
    kind,
    reservation,
    now(),
    orderId,
    version,
    jobId,
    leaseToken,
    reservation,
    versionBudget,
    reservation,
    Math.max(orderTokenBudget(store), versionBudget),
  );
  if (!result.meta.changes) {
    const order = await store.order(orderId);
    assertProcessable(order);
    if (
      order.materialVersion !== version ||
      order.job?.id !== jobId ||
      (order.job as { leaseToken?: string })?.leaseToken !== leaseToken ||
      order.job?.status !== "running" ||
      Number((order.job as { leaseExpiresAt?: number })?.leaseExpiresAt || 0) <=
        Date.now()
    )
      throw new ApiError(
        409,
        "LEASE_LOST",
        "任务状态或材料版本已经变化，不再发起模型调用",
      );
    throw new ApiError(
      422,
      "TOKEN_BUDGET",
      "已有调用和未结算调用占用预算，剩余预算不足以安全生成或检查，请联系运营者",
    );
  }
  await refreshUsage(store, jobId);
  return callId;
}
export async function reconcileUsage(
  store: Store,
  callId: string,
  amount: number,
) {
  const call = await store.first<{
    job_id: string;
    order_id: string;
    version: number;
    reserved_tokens: number;
  }>(
    "SELECT job_id,order_id,version,reserved_tokens FROM usage_calls WHERE id=?",
    callId,
  );
  if (!call)
    throw new ApiError(
      500,
      "USAGE_RESERVATION_MISSING",
      "模型调用预算记录缺失，请联系运营者",
    );
  const actual =
    Number.isFinite(amount) && amount >= 0
      ? Math.ceil(amount)
      : call.reserved_tokens;
  // This reconciliation deliberately has no runner lease predicate. Late provider responses still cost tokens.
  await store.run(
    "UPDATE usage_calls SET actual_tokens=?,status='completed' WHERE id=? AND actual_tokens IS NULL",
    actual,
    callId,
  );
  await refreshUsage(store, call.job_id);
  const total = await store.first<{ committed: number }>(
    "SELECT COALESCE(SUM(COALESCE(actual_tokens,reserved_tokens)),0) committed FROM usage_calls WHERE order_id=?",
    call.order_id,
  );
  const budgetRow = await store.first<{ budget: number }>(
    "SELECT COALESCE(json_extract(data,'$.versionTokenBudget'),60000) budget FROM jobs WHERE id=?",
    call.job_id,
  );
  if (
    (total?.committed || 0) >
      Math.max(orderTokenBudget(store), budgetRow?.budget ?? 60000) ||
    (await usageTotals(store, call.order_id, call.version)).committed >
      (budgetRow?.budget ?? 60000)
  )
    throw new ApiError(
      422,
      "TOKEN_BUDGET",
      "模型实际用量达到材料版本预算上限，未发布，请联系运营者",
    );
}
