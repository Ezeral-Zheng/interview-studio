import type { OperationsReadiness } from "@/lib/types";
import { fmt, Tag } from "./ui";
const names: Record<string, string> = {
  email: "登录邮件",
  alipay: "支付宝",
  model: "报告模型",
  tikhub: "项目资料查询",
  parser: "文档解析",
  admin: "管理员",
  publicHttps: "公网 HTTPS",
  encryption: "密钥加密",
  storage: "私有存储",
  maintenance: "后台定期任务",
};
export function Readiness({ value }: { value?: OperationsReadiness }) {
  if (!value)
    return <p className="small-copy">运营就绪信息暂不可用，请刷新。</p>;
  const m = value.maintenance;
  return (
    <section className="paper mt readiness-panel">
      <h3>上线配置与运行状态</h3>
      <p className="small-copy">
        配置不代表已通过商户产品审批、域名备案或邮件送达验证；这些上线前提仍需运营者确认。此处不发起付费健康检查。
      </p>
      <div className="readiness-grid">
        {Object.entries(value.checks).map(([id, c]) => (
          <div key={id}>
            <strong>{names[id] || id}</strong>
            <Tag
              tone={
                !c.configured
                  ? "orange"
                  : c.healthy === false
                    ? "red"
                    : "neutral"
              }
            >
              {!c.configured
                ? "待配置"
                : c.healthy === null
                  ? "已配置 · 待验证"
                  : c.healthy
                    ? "已配置 · 已验证"
                    : "已配置 · 异常"}
            </Tag>
            <small>{c.detail}</small>
          </div>
        ))}
      </div>
      <div className="tag-row mt">
        <Tag>{value.testMode ? "允许测试支付" : "测试支付关闭"}</Tag>
        <Tag>
          {value.backgroundProcessing
            ? "后台自动处理已启用"
            : "后台自动处理未启用"}
        </Tag>
        <Tag>原始材料 {value.materialRetentionDays} 天</Tag>
        <Tag>每单累计预算 {value.orderTokenBudget.toLocaleString()} tokens</Tag>
      </div>
      <p className="small-copy">
        工作任务：待处理 {value.queue.pending} · 运行中 {value.queue.running} ·
        阻塞 {value.queue.blocked}
      </p>
      <p className="small-copy">
        定期任务心跳：
        {m.fresh
          ? m.lastFailure
            ? "最近有心跳，但执行报错"
            : "最近 5 分钟内有心跳"
          : "未发现新鲜心跳，需检查运行进程"}
        。开始 {m.startedAt ? fmt(m.startedAt) : "无记录"}，完成{" "}
        {m.completedAt ? fmt(m.completedAt) : "无记录"}。
      </p>
      {m.lastFailure && (
        <p className="small-copy" role="alert">
          最近错误：{m.lastFailure}
        </p>
      )}
      {m.counts && (
        <details>
          <summary>最近定期任务统计</summary>
          <dl className="maintenance-counts">
            {Object.entries(m.counts).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}
