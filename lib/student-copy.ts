import type { Report, Refund } from "./types";

export function studentErrorMessage(
  code: string | undefined,
  message: string,
  status: number,
): string {
  if (code === "PROGRAMME_UNAVAILABLE")
    return "我们已检索该专业的面经，但目前资料不足，暂不支持购买。";
  if (["PROGRAMME_NOT_READY", "PROGRAMME_PAUSED"].includes(code || ""))
    return "该专业暂不支持购买，请选择其他专业。";
  if (/^(PAYMENT_|ALIPAY_|REFUND_)/.test(code || "")) {
    if (status >= 500 || /配置|密钥|签名|回调|接口|服务端/.test(message))
      return "付款服务暂时无法完成处理，请稍后查看订单状态或联系客服。";
    return message.replace(/运营者/g, "客服");
  }
  if (
    /^(AUTH_|EMAIL_)/.test(code || "") &&
    (status >= 500 || /未配置|服务商|密钥|配置/.test(message))
  )
    return "登录服务暂不可用，请稍后重试或联系客服。";
  if (
    /^(MODEL_|PROVIDER_|TOKEN_|ORDER_TOKEN_|RETRY_|USAGE_|LEASE_)/.test(
      code || "",
    )
  )
    return "报告暂时无法完成，请稍后重试或联系客服。";
  if (/^(COLLECTION_|KNOWLEDGE_|SEARCH_ABBREVIATION_)/.test(code || ""))
    return "该专业的面经暂时无法完成准备，请联系客服处理订单。";
  if (/^(BAIDU_|OCR_)/.test(code || ""))
    return "材料暂时无法读取。请上传清晰的文字版文件，或粘贴材料正文；仍有问题可联系客服。";
  if (
    status >= 500 ||
    /DeepSeek|TikHub|API密钥|服务端|数据库|缓存|预算|租约|模型|未配置|HTTP\s*\d{3}/i.test(
      message,
    )
  )
    return "暂时无法完成此操作，请稍后重试或联系客服。";
  return message.replace(/运营者/g, "客服");
}

export function studentReportOverview(
  report: Pick<Report, "overview" | "productType">,
): string {
  if (
    /TikHub|DeepSeek|关键词|请求预算|次.*请求|首次.*采集|复爬|自动检查|知识库版本|支持主题|后台/i.test(
      report.overview,
    )
  )
    return report.productType === "summary"
      ? "按题型整理该专业的历史面试问题，可结合相关面经原帖复习。"
      : "结合该专业的历史面试问题和你的申请材料，逐题准备回答与讨论思路。";
  return report.overview;
}

export function studentSourceType(type: string): string {
  return /待审核|未核验身份|待核验/.test(type)
    ? "公开面经自述 · 作者身份未经独立核实"
    : type;
}

export function studentRefundNote(refund: Refund): string {
  if (refund.status === "test_refunded")
    return "本次为测试订单，不涉及真实扣款或退款。";
  if (refund.status === "refunded") return "支付渠道已确认退款。";
  if (refund.status === "processing")
    return "退款正在处理中，实际到账以支付渠道确认为准。";
  if (refund.status === "failed") return "退款暂未完成，请联系客服核对。";
  if (refund.status === "requested")
    return "退款申请已收到，可在订单中查看处理进度。";
  return refund.note ? studentErrorMessage(undefined, refund.note, 200) : "";
}
