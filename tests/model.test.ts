/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { auditReport } from "../lib/model";
import type { Store } from "../lib/store";
const store = {
  env: { DEEPSEEK_API_KEY: "fake-test" },
  settings: async () => ({ model: "deepseek-flash" }),
} as unknown as Store;
test("model-assisted check rejects semantic fabrication even when JSON is structurally valid", async () => {
  let called = 0;
  const fetcher = (async () => {
    called++;
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              passed: false,
              issues: ["回答编造材料中没有的管理职责"],
              needsInput: "",
            }),
          },
        },
      ],
      usage: { total_tokens: 120 },
    });
  }) as typeof fetch;
  const result = await auditReport(store, {} as any, {} as any, [], fetcher);
  assert.equal(called, 1);
  assert.equal(result.passed, false);
  assert.match(result.detail, /管理职责/);
  assert.equal(result.tokens, 120);
});
test("malformed model audit fails closed", async () => {
  const fetcher = (async () =>
    Response.json({
      choices: [{ message: { content: '{"passed":"true"}' } }],
    })) as typeof fetch;
  await assert.rejects(
    () => auditReport(store, {} as any, {} as any, [], fetcher),
    /检查/,
  );
});
