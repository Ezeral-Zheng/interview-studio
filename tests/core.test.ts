/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { assertProcessable, canPublish, checkReport } from "../lib/core";
import { makeSampleReport, sampleMaterials } from "../lib/sample";
import { seedProgrammes } from "../lib/seed";
const paid = { paymentStatus: "test_paid", status: "paid", materialVersion: 1 };
test("no unpaid material including invitations can enter processing", () => {
  for (const paymentStatus of ["unpaid", "pending", "test_refunded"])
    assert.throws(() => assertProcessable({ ...paid, paymentStatus }), /付款/);
});
test("refund and cancel fence generation even when payment was confirmed", () => {
  for (const status of ["refunding", "refunded", "cancelled"])
    assert.throws(() => assertProcessable({ ...paid, status }), /停止/);
});
test("publication rechecks payment, refund, cancellation and input version", () => {
  assert.equal(canPublish(paid, 1, true), true);
  assert.equal(canPublish({ ...paid, status: "refunding" }, 1, true), false);
  assert.equal(canPublish(paid, 2, true), false);
  assert.equal(canPublish(paid, 1, false), false);
});
test("a sparse report cannot masquerade as a complete report", () => {
  const c = checkReport(
    {
      programmeId: "afa",
      core: [],
      extensions: [],
      sources: [],
      facts: [],
    } as any,
    "afa",
    [],
  );
  assert.ok(c.some((x) => !x.passed));
});
test("personal facts must be exact material quotes", () => {
  const materials = sampleMaterials("afa"),
    report = makeSampleReport(seedProgrammes[0], materials);
  report.facts[0].quote = "invented unsupported fact";
  const c = checkReport(report, "afa", materials);
  assert.equal(c.find((x) => x.name === "个人事实依据")?.passed, false);
});
