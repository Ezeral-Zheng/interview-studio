import type { Order, Payment } from "./types";
export function needsMaterialReview(order: Order): boolean {
  return (
    !order.fictional &&
    ["paid", "test_paid"].includes(order.paymentStatus) &&
    !order.materials?.some((m) => m.expiredAt) &&
    order.status === "needs_input" &&
    order.job?.errorCode === "MATERIAL_REVIEW_REQUIRED"
  );
}
export function canRecoverMaterialPreview(order: Order): boolean {
  return (
    !order.fictional &&
    ["paid", "test_paid"].includes(order.paymentStatus) &&
    !order.awaitingMaterials &&
    !order.materials?.some((m) => m.expiredAt) &&
    ["failed", "needs_input"].includes(order.status) &&
    order.job?.stage === "parse" &&
    (/^(BAIDU_|DOCUMENT_|PDF_|TEXT_|OCR_|EML_|DOCX_)/.test(
      order.job.errorCode || "",
    ) ||
      ["MATERIAL_TOO_LONG", "PARSE_RESULT_TOO_LARGE"].includes(
        order.job.errorCode || "",
      ))
  );
}
export function isKnowledgeWaiting(order: Order): boolean {
  return (
    ["needs_input", "processing", "waiting_knowledge", "paid"].includes(
      order.status,
    ) &&
    order.job?.stage === "knowledge" &&
    order.job?.errorCode === "KNOWLEDGE_WAITING"
  );
}
export function shouldPollOrder(
  order: Order | null,
  requestInFlight: boolean,
  payment?: Payment | null,
): boolean {
  if (
    !order ||
    needsMaterialReview(order) ||
    needsMaterialInput(order) ||
    ["delivered", "refunded", "cancelled", "needs_review"].includes(
      order.status,
    )
  )
    return false;
  return (
    requestInFlight ||
    payment?.status === "pending" ||
    order.paymentStatus === "pending" ||
    ["paid", "processing", "waiting_knowledge", "refunding"].includes(
      order.status,
    ) ||
    isKnowledgeWaiting(order)
  );
}
// Automatic checks read local state only while a checkout can still be paid.
export function shouldPollPayment(
  order: Order | null,
  payment: Payment | null,
  now: number,
): boolean {
  return Boolean(
    order &&
      ["draft", "unpaid"].includes(order.status) &&
      order.paymentStatus === "unpaid" &&
      payment?.status === "pending" &&
      Date.parse(payment.expiresAt) > now,
  );
}
const materialCodes = new Set([
  "TEXT_INSUFFICIENT",
  "PDF_UNREADABLE",
  "OCR_UNAVAILABLE",
  "TEXT_ENCODING_UNSUPPORTED",
  "EML_COMPLEX",
  "DOCX_EXPANSION_BUDGET",
  "PARSE_RESULT_TOO_LARGE",
  "BAIDU_DOCUMENT_INVALID",
  "BAIDU_EMPTY_RESULT",
  "BAIDU_INCOMPLETE_RESULT",
  "BAIDU_TASK_FAILED",
  "MATERIAL_NEEDS_INPUT",
  "MATERIAL_EXPIRED",
  "MATERIAL_MISSING",
  "CORE_MATERIALS_REQUIRED",
  "DOCUMENT_INVALID",
  "DOCUMENT_EMPTY",
  "DOCUMENT_UNSUPPORTED",
  "DOCUMENT_PARSE_FAILED",
  "MATERIAL_TOO_LONG",
  "INPUT_BUDGET",
  "INVITATION_CONFLICT",
]);
export function needsMaterialInput(order: Order): boolean {
  if (
    order.status === "needs_input" &&
    order.materials?.some((m) => m.expiredAt)
  )
    return true;
  if (order.awaitingMaterials && ["paid", "needs_input"].includes(order.status))
    return true;
  if (
    order.awaitingMaterials === undefined &&
    order.status === "paid" &&
    order.report &&
    order.materialVersion > order.report.version &&
    (!order.job || order.job.status === "done")
  )
    return true;
  return (
    order.status === "needs_input" &&
    materialCodes.has(order.job?.errorCode || "")
  );
}
export function canRetryOrder(order: Order): boolean {
  return (
    order.status === "failed" &&
    !order.awaitingMaterials &&
    ["paid", "test_paid"].includes(order.paymentStatus) &&
    order.job?.status === "failed" &&
    order.job.attempts < 3 &&
    [
      "BAIDU_NETWORK",
      "BAIDU_UNAVAILABLE",
      "BAIDU_RESPONSE_INVALID",
      "BAIDU_TOKEN_EXPIRED",
      "BAIDU_RESULT_MISSING",
      "PROCESS_FAILED",
      "MODEL_GENERATION_FAILED",
      "MODEL_INCOMPLETE",
      "MODEL_JSON_INVALID",
      "MODEL_REPORT_SCHEMA_INVALID",
      "MODEL_AUDIT_FAILED",
      "MODEL_AUDIT_INVALID",
    ].includes(order.job.errorCode || "")
  );
}
