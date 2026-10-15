import test from "node:test";
import assert from "node:assert/strict";
import { shouldPollOrder, isKnowledgeWaiting } from "../lib/presentation";
import type { Order } from "../lib/types";
const waiting = {
  status: "needs_input",
  job: { stage: "knowledge", errorCode: "KNOWLEDGE_WAITING" },
} as Order;
test("shared knowledge preparation continues polling after the initiating payment request ends", () => {
  assert.equal(shouldPollOrder(waiting, false), true);
  assert.equal(isKnowledgeWaiting(waiting), true);
});
test("genuine missing student input does not keep polling or masquerade as knowledge preparation", () => {
  const missing = {
    status: "needs_input",
    job: { stage: "parse", errorCode: "MATERIAL_NEEDS_INPUT" },
  } as Order;
  assert.equal(shouldPollOrder(missing, false), false);
  assert.equal(isKnowledgeWaiting(missing), false);
});
test("delivered or refunded orders stop polling even while an old request settles", () => {
  assert.equal(shouldPollOrder({ status: "delivered" } as Order, true), false);
  assert.equal(shouldPollOrder({ status: "refunded" } as Order, true), false);
});
