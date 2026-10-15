/* eslint-disable @typescript-eslint/no-explicit-any -- Deliberately malformed provider payloads exercise the runtime trust boundary. */
import test from "node:test";
import assert from "node:assert/strict";
import { checkReport } from "../lib/core";
import { makeSampleReport, sampleMaterials } from "../lib/sample";
import { seedProgrammes } from "../lib/seed";
const mutations: [string, (report: any) => void][] = [
  ["missing gaps", (r) => delete r.gaps],
  ["missing theme avoid", (r) => delete r.themes[0].avoid],
  ["missing plan tasks", (r) => delete r.plan[0].tasks],
  ["wrong plan tasks type", (r) => (r.plan[0].tasks = "not an array")],
  ["missing priority strings", (r) => (r.priorities = [null])],
  ["invalid strength evidence", (r) => (r.strengths[0].evidence = {})],
  ["non-string core answer", (r) => (r.core[0].english = 42)],
  ["null core question", (r) => (r.core[0] = null)],
  ["missing extension outline", (r) => delete r.extensions[0].outline],
  ["missing source type", (r) => delete r.sources[0].type],
  ["unsafe source URL", (r) => (r.sources[0].url = "javascript:alert(1)")],
  ["invalid fact material ID", (r) => (r.facts[0].materialId = {})],
  ["invalid model type", (r) => (r.model = {})],
  [
    "invalid checks array",
    (r) => (r.checks = [{ name: "bad", passed: "yes", detail: [] }]),
  ],
];
for (const [label, mutate] of mutations)
  test("runtime report schema rejects " + label, () => {
    const materials = sampleMaterials("afa"),
      report = makeSampleReport(seedProgrammes[0], materials);
    mutate(report);
    let checks: ReturnType<typeof checkReport> = [];
    assert.doesNotThrow(() => {
      checks = checkReport(report, "afa", materials);
    });
    assert.equal(
      checks.some((c) => !c.passed),
      true,
    );
  });
test("null and primitive provider reports fail safely", () => {
  for (const payload of [null, undefined, 42, "report", []]) {
    assert.doesNotThrow(() => checkReport(payload as any, "afa", []));
    assert.ok(checkReport(payload as any, "afa", []).some((c) => !c.passed));
  }
});
