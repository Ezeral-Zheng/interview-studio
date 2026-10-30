import test from "node:test";
import assert from "node:assert/strict";
import { checkoutIssue } from "../lib/checkout-policy";
import type { Material } from "../lib/types";
const core = [
  { kind: "ps", name: "ps.pdf" },
  { kind: "cv", name: "cv.pdf" },
] as Material[];
test("checkout requires valid core materials and rejects every expired optional attachment", () => {
  assert.equal(checkoutIssue(core, "ready"), null);
  assert.equal(
    checkoutIssue(core.slice(0, 1), "ready")?.code,
    "CORE_MATERIALS_REQUIRED",
  );
  for (const kind of ["ps", "cv", "extra", "invitation"] as const) {
    const materials = [
      ...core,
      { kind, name: kind + ".pdf", expiredAt: "2020-01-01" },
    ] as Material[];
    const issue = checkoutIssue(materials, "ready");
    assert.equal(issue?.code, "MATERIAL_EXPIRED");
    assert.match(issue!.message, /删除.*重新上传/);
  }
});
test("checkout pauses unavailable programmes while allowing accepted uncollected states", () => {
  for (const status of [
    "ready",
    "accepted",
    "collecting",
    "needs_review",
    "insufficient",
  ])
    assert.equal(checkoutIssue(core, status), null);
  for (const status of ["paused", "new", "pending", undefined])
    assert.equal(checkoutIssue(core, status)?.code, "PROGRAMME_NOT_READY");
});
