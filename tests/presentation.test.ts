import test from "node:test";
import {
  needsMaterialReview,
  canRecoverMaterialPreview,
} from "../lib/presentation";
import assert from "node:assert/strict";
test("material confirmation pauses polling and parser failures offer a bounded preview recovery", () => {
  const waiting = {
    status: "needs_input",
    paymentStatus: "test_paid",
    fictional: false,
    job: { stage: "review", errorCode: "MATERIAL_REVIEW_REQUIRED" },
  } as Order;
  assert.equal(needsMaterialReview(waiting), true);
  assert.equal(shouldPollOrder(waiting, true), false);
  const failed = {
    ...waiting,
    status: "failed",
    job: { stage: "parse", errorCode: "BAIDU_NETWORK", attempts: 3 },
  } as Order;
  assert.equal(canRecoverMaterialPreview(failed), true);
  assert.equal(
    canRecoverMaterialPreview({ ...failed, status: "refunded" }),
    false,
  );
  assert.equal(
    canRecoverMaterialPreview({
      ...failed,
      job: { stage: "generate", errorCode: "TOKEN_BUDGET" },
    } as Order),
    false,
  );
});
import {
  shouldPollOrder,
  shouldPollPayment,
  isKnowledgeWaiting,
  canRetryOrder,
  needsMaterialInput,
} from "../lib/presentation";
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
test("pending payment and refund processing poll only local order state", () => {
  assert.equal(
    shouldPollOrder(
      { status: "draft", paymentStatus: "unpaid" } as Order,
      false,
      { status: "pending" } as import("../lib/types").Payment,
    ),
    true,
  );
  assert.equal(shouldPollOrder({ status: "refunding" } as Order, false), true);
  assert.equal(
    shouldPollOrder({ status: "needs_review" } as Order, false),
    false,
  );
});
test("deferred shared collection is waiting in the persisted processing state", () => {
  const deferred = {
    status: "processing",
    job: {
      status: "pending",
      stage: "knowledge",
      errorCode: "KNOWLEDGE_WAITING",
    },
  } as Order;
  assert.equal(isKnowledgeWaiting(deferred), true);
});
test("expired unpaid intents are not treated as settled payment", () => {
  assert.equal(
    shouldPollOrder(
      { status: "draft", paymentStatus: "unpaid" } as Order,
      false,
    ),
    false,
  );
  assert.equal(
    shouldPollOrder(
      { status: "cancelled", paymentStatus: "pending" } as Order,
      true,
    ),
    false,
  );
});

test("retry is limited to recoverable failures within the existing attempt budget", () => {
  const failed = {
    status: "failed",
    paymentStatus: "paid",
    job: {
      status: "failed",
      attempts: 2,
      errorCode: "MODEL_GENERATION_FAILED",
    },
  } as Order;
  assert.equal(canRetryOrder(failed), true);
  assert.equal(
    canRetryOrder({ ...failed, job: { ...failed.job!, attempts: 3 } }),
    false,
  );
  for (const code of [
    "TOKEN_BUDGET",
    "ORDER_TOKEN_BUDGET",
    "RETRY_BUDGET",
    "MODEL_NOT_CONFIGURED",
    "UNKNOWN",
  ]) {
    assert.equal(
      canRetryOrder({ ...failed, job: { ...failed.job!, errorCode: code } }),
      false,
    );
    assert.equal(
      needsMaterialInput({
        ...failed,
        status: "needs_input",
        job: { ...failed.job!, errorCode: code },
      }),
      false,
    );
  }
  assert.equal(
    needsMaterialInput({
      ...failed,
      status: "needs_input",
      job: { ...failed.job!, errorCode: "MATERIAL_EXPIRED" },
    }),
    true,
  );
  assert.equal(canRetryOrder({ ...failed, status: "refunding" }), false);
  assert.equal(canRetryOrder({ ...failed, awaitingMaterials: true }), false);
});
test("an open delivered-report revision waits for materials while a newly paid order runs automatically", () => {
  const revision = {
    status: "paid",
    paymentStatus: "paid",
    materialVersion: 4,
    report: { version: 3 },
    job: { status: "done" },
  } as Order;
  assert.equal(needsMaterialInput(revision), true);
  assert.equal(shouldPollOrder(revision, false), false);
  assert.equal(
    needsMaterialInput({
      status: "paid",
      paymentStatus: "paid",
      materialVersion: 3,
    } as Order),
    false,
  );
  assert.equal(
    shouldPollOrder(
      { status: "paid", paymentStatus: "paid", materialVersion: 3 } as Order,
      false,
    ),
    true,
  );
});
test("unreadable materials request replacement while programme coverage needs operator help", () => {
  for (const code of [
    "TEXT_INSUFFICIENT",
    "PDF_UNREADABLE",
    "OCR_UNAVAILABLE",
    "TEXT_ENCODING_UNSUPPORTED",
    "EML_COMPLEX",
  ]) {
    assert.equal(
      needsMaterialInput({
        status: "needs_input",
        job: { errorCode: code },
      } as Order),
      true,
    );
  }
  assert.equal(
    needsMaterialInput({
      status: "needs_input",
      job: { errorCode: "KNOWLEDGE_NOT_READY" },
    } as Order),
    false,
  );
});

test("persisted material-edit hold is an editable draft even before a first report", () => {
  const held = {
    status: "paid",
    paymentStatus: "test_paid",
    materialVersion: 5,
    awaitingMaterials: true,
    job: { status: "needs_input", errorCode: "MATERIAL_NEEDS_INPUT" },
  } as Order;
  assert.equal(needsMaterialInput(held), true);
  assert.equal(shouldPollOrder(held, false), false);
  assert.equal(
    needsMaterialInput({
      ...held,
      awaitingMaterials: false,
      job: { ...held.job!, status: "pending" },
    }),
    false,
  );
  assert.equal(
    shouldPollOrder(
      {
        ...held,
        awaitingMaterials: false,
        job: { ...held.job!, status: "pending" },
      },
      false,
    ),
    true,
  );
});

test("local payment reads poll only active unexpired pending checkout", () => {
  const now = Date.parse("2026-10-30T10:00:00Z");
  const order = { status: "draft", paymentStatus: "unpaid" } as Order;
  const pending = {
    status: "pending",
    expiresAt: "2026-10-30T10:30:00Z",
  } as import("../lib/types").Payment;
  assert.equal(shouldPollPayment(order, pending, now), true);
  assert.equal(shouldPollPayment(order, null, now), false);
  assert.equal(shouldPollPayment(null, pending, now), false);
  for (const status of ["closed", "needs_review", "paid", "refunded"] as const)
    assert.equal(shouldPollPayment(order, { ...pending, status }, now), false);
  assert.equal(
    shouldPollPayment(
      order,
      { ...pending, expiresAt: "2026-10-30T10:00:00Z" },
      now,
    ),
    false,
  );
  assert.equal(
    shouldPollPayment(order, { ...pending, expiresAt: "invalid" }, now),
    false,
  );
  assert.equal(
    shouldPollPayment(order, pending, Date.parse(pending.expiresAt) + 1),
    false,
  );
  for (const status of [
    "paid",
    "processing",
    "delivered",
    "refunding",
    "refunded",
    "cancelled",
    "needs_review",
  ])
    assert.equal(shouldPollPayment({ ...order, status }, pending, now), false);
  for (const paymentStatus of [
    "paid",
    "test_paid",
    "refunded",
    "test_refunded",
  ])
    assert.equal(
      shouldPollPayment({ ...order, paymentStatus }, pending, now),
      false,
    );
});

test("explicitly submitted revision polls while its previous published job is still the latest job", () => {
  const snapshot = {
    status: "paid",
    paymentStatus: "paid",
    materialVersion: 3,
    awaitingMaterials: false,
    report: { version: 2 },
    job: { status: "done", stage: "done" },
  } as Order;
  assert.equal(needsMaterialInput(snapshot), false);
  assert.equal(shouldPollOrder(snapshot, false), true);
  assert.equal(needsMaterialInput({ ...snapshot, job: undefined }), false);
  assert.equal(shouldPollOrder({ ...snapshot, job: undefined }, false), true);
  assert.equal(
    needsMaterialInput({ ...snapshot, awaitingMaterials: true }),
    true,
  );
  assert.equal(
    shouldPollOrder({ ...snapshot, awaitingMaterials: true }, false),
    false,
  );
  assert.equal(
    needsMaterialInput({ ...snapshot, awaitingMaterials: undefined }),
    true,
  );
});
