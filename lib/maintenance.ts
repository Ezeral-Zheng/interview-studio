import { ApiError } from "./core";
import { now, type Store } from "./store";
import { deleteMaterialObjects } from "./baidu-parser";
import { alipayConfigured } from "./alipay";
import { reconcilePendingPayments, reconcilePendingRefunds } from "./payments";
import { recoverWork, drainWorkQueue } from "./work-queue";
import { retryUnavailableProgrammeRefunds } from "./knowledge-refund";
import type { Material } from "./types";
export function boundedInteger(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = value === undefined || value === "" ? fallback : Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max
    ? parsed
    : fallback;
}
export const retentionDays = (store: Store) =>
  boundedInteger(store.env.MATERIAL_RETENTION_DAYS, 30, 1, 365);
export async function authorizeMaintenance(store: Store, request: Request) {
  const expected = store.env.MAINTENANCE_TOKEN;
  if (!expected || expected.length < 32)
    throw new ApiError(
      503,
      "MAINTENANCE_NOT_CONFIGURED",
      "维护服务凭据尚未配置",
    );
  const provided =
    /^Bearer ([^\s]+)$/.exec(request.headers.get("Authorization") || "")?.[1] ||
    "";
  // Hash to fixed-length bytes first, then compare without secret-dependent early exits.
  const [a, b] = await Promise.all(
    [expected, provided].map((value) =>
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  );
  let mismatch = 0;
  const aa = new Uint8Array(a),
    bb = new Uint8Array(b);
  for (let i = 0; i < aa.length; i++) mismatch |= aa[i] ^ bb[i];
  if (mismatch !== 0 || provided.length < 32)
    throw new ApiError(401, "MAINTENANCE_AUTH_REQUIRED", "维护凭据无效");
}
export async function expireMaterials(store: Store, limit = 50) {
  const cutoff = new Date(
    Date.now() - retentionDays(store) * 86400000,
  ).toISOString();
  const eligible =
    "NOT EXISTS(SELECT 1 FROM jobs JOIN orders ON orders.id=jobs.order_id AND orders.material_version=jobs.version WHERE jobs.order_id=materials.order_id AND jobs.status='running' AND COALESCE(json_extract(jobs.data,'$.leaseExpiresAt'),0)>?)";
  const rows = await store.all<{
    id: string;
    object_key: string;
    data: string;
  }>(
    `SELECT id,object_key,data FROM materials WHERE json_extract(data,'$.createdAt')<? AND json_extract(data,'$.objectsDeletedAt') IS NULL AND ${eligible} ORDER BY rowid LIMIT ?`,
    cutoff,
    Date.now(),
    limit,
  );
  let expired = 0;
  for (const row of rows) {
    const old: Material & { expiredAt?: string } = JSON.parse(row.data);
    // Whitelist metadata: removes any historical text-bearing fields, including parser JSON.
    const metadata = {
      id: old.id,
      kind: old.kind,
      name: old.name,
      size: old.size,
      type: old.type,
      createdAt: old.createdAt,
      parsed: false,
      expiredAt: old.expiredAt || now(),
    };
    const saved = await store.run(
      `UPDATE materials SET parsed_text=NULL,data=? WHERE id=? AND ${eligible}`,
      JSON.stringify(metadata),
      row.id,
      Date.now(),
    );
    if (!saved.meta.changes) continue;
    // Keep deletion pending if the binding is temporarily absent; never claim an object was erased.
    if (!store.env.BUCKET) continue;
    await deleteMaterialObjects(store.env, row.object_key);
    await store.run(
      "UPDATE materials SET data=json_set(data,'$.objectsDeletedAt',?) WHERE id=? AND json_extract(data,'$.expiredAt') IS NOT NULL",
      now(),
      row.id,
    );
    expired++;
  }
  return expired;
}
export async function expireCollections(store: Store) {
  // Expire only workers with no heartbeat; long-running live tasks keep their claim.
  const rows = await store.all<{ programme_id: string }>(
    "SELECT programme_id FROM collections WHERE status='running' AND COALESCE(json_extract(data,'$.heartbeatAt'),json_extract(data,'$.startedAt'),'')<? LIMIT 20",
    new Date(Date.now() - 600000).toISOString(),
  );
  for (const row of rows)
    await store.db.batch([
      store.db
        .prepare(
          "UPDATE collections SET status='failed',data=json_set(data,'$.code','COLLECTION_STALLED','$.failedAt',?) WHERE programme_id=? AND status='running' AND COALESCE(json_extract(data,'$.heartbeatAt'),json_extract(data,'$.startedAt'),'')<?",
        )
        .bind(
          now(),
          row.programme_id,
          new Date(Date.now() - 600000).toISOString(),
        ),
      store.db
        .prepare(
          "UPDATE programmes SET data=json_set(data,'$.status','needs_review','$.summary','首次采集处理中断，请核查已记录的请求和资料；不会重新自动采集。') WHERE id=? AND json_extract(data,'$.status')='collecting' AND EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='failed')",
        )
        .bind(row.programme_id),
    ]);
  return rows.length;
}
export type MaintenanceSnapshot = {
  startedAt: string;
  completedAt?: string;
  lastFailure?: string | null;
  counts?: Record<string, unknown>;
};
export async function runMaintenance(store: Store) {
  const previous = await store.json<MaintenanceSnapshot>(
    "maintenance_state",
    "main",
  );
  const state: MaintenanceSnapshot = {
    startedAt: now(),
    completedAt: previous?.completedAt,
    lastFailure: previous?.lastFailure || null,
  };
  const save = () =>
    store.run(
      "INSERT INTO maintenance_state(id,data) VALUES('main',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
      JSON.stringify(state),
    );
  await save();
  try {
    const collections = await expireCollections(store);
    await recoverWork(store);
    const payments = alipayConfigured(store.env)
      ? await reconcilePendingPayments(store, 3)
      : { checked: 0, confirmed: 0, failed: 0 };
    const refunds = alipayConfigured(store.env)
      ? await reconcilePendingRefunds(store, 3)
      : { checked: 0 };
    await retryUnavailableProgrammeRefunds(store);
    const work = await drainWorkQueue(store, 1);
    const materials = await expireMaterials(store);
    // Keep code request timestamps one day for abuse limits; expired sessions have no purpose.
    const sessions = await store.run(
      "DELETE FROM auth_sessions WHERE rowid IN (SELECT rowid FROM auth_sessions WHERE expires_at<=? LIMIT 1000)",
      Date.now(),
    );
    const codes = await store.run(
      "DELETE FROM auth_email_codes WHERE rowid IN (SELECT rowid FROM auth_email_codes WHERE expires_at<=? AND created_at<? LIMIT 1000)",
      Date.now(),
      Date.now() - 86400000,
    );
    state.completedAt = now();
    state.lastFailure = payments.failed
      ? "PAYMENT_RECONCILIATION_FAILED"
      : work.blocked
        ? "WORK_BLOCKED"
        : null;
    state.counts = {
      collections,
      payments,
      refunds,
      work,
      materials,
      sessions: sessions.meta.changes,
      codes: codes.meta.changes,
    };
    await save();
    return state;
  } catch (error) {
    state.lastFailure =
      error instanceof ApiError ? error.code : "MAINTENANCE_FAILED";
    await save();
    throw new ApiError(
      503,
      "MAINTENANCE_FAILED",
      "维护任务未完成，请检查管理员运行状态",
    );
  }
}
