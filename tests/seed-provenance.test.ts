import test from "node:test";
import assert from "node:assert/strict";
import { seedProgrammes } from "../lib/seed";
test("self-introduction evidence excludes the AFA record explicitly skipping that question", () => {
  const p = seedProgrammes.find((p) => p.id === "afa")!;
  const q = p.questions!.find((q) => q.id === "afa-q1")!;
  assert.ok(
    !q.sourceIds.includes("afa-S08"),
    "S08明确跳过自介，不能作为被问自介的正面依据",
  );
  assert.ok(q.sourceIds.includes("afa-S13"));
});
test("reverse-question evidence excludes ambiguous 提问-only AFA record", () => {
  const p = seedProgrammes.find((p) => p.id === "afa")!;
  const q = p.questions!.find((q) => q.id === "afa-q8")!;
  assert.ok(
    !q.sourceIds.includes("afa-S22"),
    "S22提问含义不明，不能说已明确反问",
  );
  assert.ok(q.sourceIds.length > 0);
});
