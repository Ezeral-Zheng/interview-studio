import test from "node:test";
import assert from "node:assert/strict";
import { sampleMaterials, makeSampleReport } from "../lib/sample";
import { encryptSecret, decryptSecret } from "../lib/crypto";
import { checkReport } from "../lib/core";
import { seedProgrammes } from "../lib/seed";
test("both fictional programme samples pass full checks with traceable material facts", () => {
  for (const p of seedProgrammes) {
    const m = sampleMaterials(p.id);
    const r = makeSampleReport(p, m);
    assert.equal(r.fictional, true);
    assert.equal(r.core.length, 8);
    assert.equal(r.extensions.length, 12);
    assert.ok(checkReport(r, p.id, m).every((c) => c.passed));
  }
});
test("provider secret ciphertext is authenticated and cannot be read without app secret", async () => {
  const c = await encryptSecret("sk-private-value", "application-key");
  assert.ok(!c.includes("sk-private-value"));
  assert.equal(await decryptSecret(c, "application-key"), "sk-private-value");
  await assert.rejects(() => decryptSecret(c, "wrong-key"));
});
