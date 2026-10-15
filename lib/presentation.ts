import type { Order } from "./types";
export function isKnowledgeWaiting(order: Order): boolean {
  return (
    order.status === "needs_input" &&
    order.job?.stage === "knowledge" &&
    order.job?.errorCode === "KNOWLEDGE_WAITING"
  );
}
export function shouldPollOrder(
  order: Order | null,
  requestInFlight: boolean,
): boolean {
  if (!order || ["delivered", "refunded", "cancelled"].includes(order.status))
    return false;
  return (
    requestInFlight ||
    ["paid", "processing", "waiting_knowledge"].includes(order.status) ||
    isKnowledgeWaiting(order)
  );
}
