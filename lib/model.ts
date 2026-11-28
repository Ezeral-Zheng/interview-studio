import { runReportAudit, type AuditOptions } from "./model-audit";
import { generateLegacyReport } from "./model-legacy";
import { ApiError } from "./core";
import {
  generateCurrentReport,
  type CurrentGenerationOptions,
} from "./model-current";
import { decryptSecret } from "./crypto";
import type { Store } from "./store";
import type { Programme, Material, Report } from "./types";
export async function providerKey(store: Store) {
  const s = await store.settings();
  if (s.encryptedApiKey)
    return decryptSecret(s.encryptedApiKey, store.env.APP_ENCRYPTION_KEY ?? "");
  const key = store.env.DEEPSEEK_API_KEY;
  if (!key)
    throw new ApiError(
      409,
      "MODEL_NOT_CONFIGURED",
      "真实材料需要DeepSeek生成。运营者尚未配置API密钥，请联系运营者或申请测试退款；不会返回虚构的个人化报告。",
    );
  return key;
}
export async function testProvider(store: Store) {
  const key = await providerKey(store),
    s = await store.settings();
  const response = await fetch("https://api.deepseek.com/models", {
    headers: { Authorization: "Bearer " + key },
  });
  if (!response.ok)
    throw new ApiError(
      502,
      "MODEL_CONNECTION_FAILED",
      "DeepSeek连接失败，请检查API密钥与账户状态",
    );
  const body = (await response.json()) as { data: { id: string }[] };
  if (!body.data.some((m) => m.id === s.model))
    throw new ApiError(
      409,
      "MODEL_UNAVAILABLE",
      "当前账户模型列表未包含 " + s.model + "，请修改模型设置",
    );
  return {
    ok: true,
    model: s.model,
    message: "已连接DeepSeek，模型在当前账户可用列表中",
  };
}
export async function generateReport(
  store: Store,
  p: Programme,
  materials: Material[],
  version: number,
  previousErrors = "",
  onUsage?: (tokens: number) => Promise<void>,
  onBeforeCall?: () => Promise<void>,
  options: CurrentGenerationOptions = {},
) {
  if (store.env.REPORT_FORMAT_VERSION !== "4" && p.formatVersion !== 4)
    return generateLegacyReport(
      store,
      p,
      materials,
      version,
      previousErrors,
      onUsage,
      onBeforeCall,
      options.fetcher,
    );
  const key = await providerKey(store);
  return generateCurrentReport(
    store,
    p,
    materials,
    version,
    key,
    previousErrors,
    onUsage,
    onBeforeCall,
    options,
  );
}

export async function auditReport(
  store: Store,
  report: Report,
  p: Programme,
  materials: Material[],
  fetcher: typeof fetch = fetch,
  onUsage?: (tokens: number) => Promise<void>,
  onBeforeCall?: () => Promise<void>,
  options: AuditOptions = {},
) {
  return runReportAudit(
    store,
    await providerKey(store),
    report,
    p,
    materials,
    fetcher,
    onUsage,
    onBeforeCall,
    options,
  );
}
