import type { Store } from "./store";
import { alipayConfigured } from "./alipay";
import { emailDeliveryConfigured } from "./email";
import { baiduConfigured } from "./baidu-parser";
import { retentionDays, type MaintenanceSnapshot } from "./maintenance";
import { orderTokenBudget } from "./usage";
import type { OperationsReadiness, CacheMetrics } from "./types";
export async function operationsReadiness(
  store: Store,
): Promise<OperationsReadiness> {
  const settings = await store.settings();
  const heartbeat = await store.json<MaintenanceSnapshot>(
    "maintenance_state",
    "main",
  );
  const at = heartbeat?.completedAt || heartbeat?.startedAt;
  const fresh = !!at && Date.now() - Date.parse(at) <= 300000;
  let https = false;
  try {
    const url = new URL(store.env.APP_PUBLIC_URL || "");
    https =
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash;
  } catch {}
  const encrypted = store.env.APP_ENCRYPTION_KEY || "";
  const encryption = encrypted.length >= 32 && new Set(encrypted).size >= 8;
  const admin =
    !!store.env.ADMIN_EMAILS?.split(",").some((email) => email.trim()) ||
    !!(await store.first("SELECT id FROM admin_claim WHERE id='singleton'"));
  const check = (
    configured: boolean,
    detail: string,
    healthy: boolean | null = null,
  ) => ({ configured, healthy, detail });
  return {
    checks: {
      email: check(
        emailDeliveryConfigured(store.env),
        "仅检查发送配置，未发送付费验证邮件",
      ),
      alipay: check(
        alipayConfigured(store.env),
        "仅检查密钥和收款方配置，商户及产品权限需运营者核实",
      ),
      model: check(
        settings.providerConfigured,
        "仅检查模型配置，未调用模型验证",
      ),
      tikhub: check(
        !!store.env.TIKHUB_API_KEY,
        "仅检查采集配置，未发起付费请求",
      ),
      parser: check(
        baiduConfigured(store.env),
        "百度解析可选；TXT可直接读取，未调用解析服务",
      ),
      admin: check(admin, "管理员邮箱白名单或已认领管理员", admin),
      publicHttps: check(
        https,
        "对外地址应为不含路径和查询参数的HTTPS来源",
        https,
      ),
      encryption: check(
        encryption,
        "服务端加密密钥至少32字符且具备足够字符多样性",
        encryption,
      ),
      storage: check(
        !!store.env.DB && !!store.env.BUCKET,
        "仅检查D1及私人R2绑定，未执行远端写入探测",
      ),
      maintenance: check(
        (store.env.MAINTENANCE_TOKEN || "").length >= 32,
        "需要独立外部调度器持续调用维护接口",
        fresh && !heartbeat?.lastFailure,
      ),
    },
    testMode: store.env.TEST_PAYMENTS_ENABLED === "true",
    backgroundProcessing: store.env.BACKGROUND_PROCESSING === "true",
    materialRetentionDays: retentionDays(store),
    orderTokenBudget: orderTokenBudget(store),
    queue: (await store.first<{
      pending: number;
      running: number;
      blocked: number;
    }>(
      "SELECT COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) pending,COALESCE(SUM(CASE WHEN status='running' THEN 1 ELSE 0 END),0) running,COALESCE(SUM(CASE WHEN status='blocked' THEN 1 ELSE 0 END),0) blocked FROM work_queue",
    ))!,
    maintenance: {
      fresh,
      startedAt: heartbeat?.startedAt || null,
      completedAt: heartbeat?.completedAt || null,
      lastFailure: heartbeat?.lastFailure || null,
      counts: heartbeat?.counts || null,
    },
  };
}
export async function cacheMetrics(store: Store): Promise<CacheMetrics> {
  const byProgrammeVersion = await store.all<
    CacheMetrics["byProgrammeVersion"][number]
  >(
    "SELECT programme_id programmeId,knowledge_version knowledgeVersion,COUNT(*) uses,SUM(cache_hit) hits,SUM(CASE WHEN cache_hit=0 THEN 1 ELSE 0 END) firstCollectionUses FROM knowledge_usage GROUP BY programme_id,knowledge_version ORDER BY programme_id,knowledge_version",
  );
  const collections = await store.all<CacheMetrics["collections"][number]>(
    "SELECT programme_id programmeId,status,COALESCE(json_extract(data,'$.requests'),0) requests,json_extract(data,'$.knowledgeVersion') knowledgeVersion FROM collections ORDER BY programme_id",
  );
  return {
    uses: byProgrammeVersion.reduce((n, row) => n + row.uses, 0),
    hits: byProgrammeVersion.reduce((n, row) => n + row.hits, 0),
    firstCollections: collections.length,
    requests: collections.reduce((n, row) => n + row.requests, 0),
    byProgrammeVersion,
    collections,
  };
}
