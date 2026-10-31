/* eslint-disable @typescript-eslint/no-explicit-any -- Exercise untrusted API payloads and D1 boundaries. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, other } from "./harness";
import { Store } from "../lib/store";
import { drainWorkQueue } from "../lib/work-queue";
const ps =
  "I studied accounting and independently analysed business records during a research project.";
const cv =
  "Education in finance. Internship: cleaned records and presented findings to the project team.";
async function fixture() {
  const f = setup();
  f.env.BACKGROUND_PROCESSING = "true";
  const id = (await call(f.env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const [kind, text] of [
    ["ps", ps],
    ["cv", cv],
  ])
    await call(f.env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text,
    });
  const before = (await call(f.env, `/orders/${id}`)).body.order;
  await call(f.env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: id,
  });
  const store = new Store(f.env);
  await drainWorkQueue(store);
  return { ...f, id, store, before, order: await store.order(id) };
}
const decisions = (o: any) =>
  o.materials.map((m: any) => ({ id: m.id, action: "confirm" }));
test("real paid uploads wait for owner review before knowledge and model work, without burning attempts", async () => {
  const f = await fixture();
  assert.equal(f.order.status, "needs_input");
  assert.equal(f.order.job?.errorCode, "MATERIAL_REVIEW_REQUIRED");
  assert.equal(f.order.job?.stage, "review");
  assert.equal(f.order.job?.attempts, 0);
  assert.equal(f.order.materials[0].text, ps);
  assert.equal((f.order.materials[0] as any).review.status, "pending");
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM usage_calls").get()!.n, 0);
  assert.equal(
    f.sql.prepare("SELECT COUNT(*) n FROM knowledge_usage").get()!.n,
    0,
  );
  assert.equal(f.before.materials[0].text, undefined);
  const history = (await call(f.env, "/orders")).body;
  assert.equal(JSON.stringify(history).includes(ps), false);
  await call(f.env, `/orders/${f.id}/process`, "POST", {});
  await drainWorkQueue(f.store);
  assert.equal(
    (await f.store.order(f.id)).job?.errorCode,
    "MATERIAL_REVIEW_REQUIRED",
  );
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM usage_calls").get()!.n, 0);
});
test("confirmation transaction preserves supplemented extraction and fully replaces incorrect extraction", async () => {
  const f = await fixture();
  const mats = f.order.materials;
  const extra =
    "I personally checked the analysis and presented it to the supervisor.";
  const replacement =
    "Corrected CV: I studied economics and built a financial model for a course assignment.";
  const result = await call(f.env, `/orders/${f.id}/material-review`, "POST", {
    version: f.order.materialVersion,
    materials: [
      { id: mats[0].id, action: "supplement", text: extra },
      { id: mats[1].id, action: "replace", text: replacement },
    ],
  });
  assert.equal(result.status, 200);
  const current = await f.store.order(f.id);
  assert.equal(current.materialVersion, f.order.materialVersion + 1);
  assert.equal((current.materials[0] as any).review.status, "confirmed");
  assert.ok(current.materials[0].text!.includes(ps));
  assert.ok(current.materials[0].text!.includes(extra));
  assert.equal(current.materials[1].text, replacement);
  assert.equal(current.materials[1].text!.includes(cv), false);
  const repeated = await call(
    f.env,
    `/orders/${f.id}/material-review`,
    "POST",
    {
      version: f.order.materialVersion,
      materials: decisions(f.order),
    },
  );
  assert.equal(repeated.status, 409);
  assert.equal((await f.store.order(f.id)).materials[1].text, replacement);
  const original = globalThis.fetch;
  let supplied: any;
  f.env.DEEPSEEK_API_KEY = "fake-review-model";
  globalThis.fetch = async (_url, init) => {
    supplied = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    ).materials;
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              needsInput: "Fixture stops after inspecting confirmed text",
            }),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 1 },
    });
  };
  try {
    await drainWorkQueue(f.store);
    assert.ok(supplied.find((m: any) => m.kind === "ps").text.includes(extra));
    assert.equal(supplied.find((m: any) => m.kind === "cv").text, replacement);
  } finally {
    globalThis.fetch = original;
  }
});
test("confirmation rejects unpaid, foreign, missing, duplicate and oversized material decisions", async () => {
  const f = await fixture();
  const base = {
    version: f.order.materialVersion,
    materials: decisions(f.order),
  };
  assert.equal(
    (await call(f.env, `/orders/${f.id}/material-review`, "POST", base, other))
      .status,
    404,
  );
  for (const materials of [
    base.materials.slice(0, 1),
    [base.materials[0], base.materials[0]],
    base.materials.map((m: any) => ({
      ...m,
      action: "replace",
      text: "x".repeat(24001),
    })),
  ]) {
    assert.ok(
      (
        await call(f.env, `/orders/${f.id}/material-review`, "POST", {
          ...base,
          materials,
        })
      ).status >= 400,
    );
    assert.equal(
      (await f.store.order(f.id)).materialVersion,
      f.order.materialVersion,
    );
  }
  f.sql
    .prepare("UPDATE orders SET payment_status='unpaid' WHERE id=?")
    .run(f.id);
  assert.equal(
    (await call(f.env, `/orders/${f.id}/material-review`, "POST", base)).status,
    409,
  );
});
test("expired and refunded materials cannot be confirmed and refund races roll back material writes", async () => {
  const f = await fixture();
  const payload = {
    version: f.order.materialVersion,
    materials: decisions(f.order),
  };
  f.sql
    .prepare(
      "UPDATE materials SET data=json_set(data,'$.expiredAt','2026-01-01') WHERE id=?",
    )
    .run(f.order.materials[0].id);
  assert.equal(
    (await call(f.env, `/orders/${f.id}/material-review`, "POST", payload))
      .status,
    409,
  );
  f.sql
    .prepare(
      "UPDATE materials SET data=json_remove(data,'$.expiredAt') WHERE id=?",
    )
    .run(f.order.materials[0].id);
  const batch = f.env.DB.batch.bind(f.env.DB);
  f.env.DB.batch = async (statements: any[]) => {
    f.sql.prepare("UPDATE orders SET status='refunding' WHERE id=?").run(f.id);
    return batch(statements);
  };
  assert.equal(
    (await call(f.env, `/orders/${f.id}/material-review`, "POST", payload))
      .status,
    409,
  );
  const saved = JSON.parse(
    String(
      f.sql
        .prepare("SELECT data FROM materials WHERE id=?")
        .get(f.order.materials[0].id)!.data,
    ),
  );
  assert.equal(saved.review.status, "pending");
});
test("failed parsing can enter a fresh preview version while preserving provider task state", async () => {
  const f = await fixture();
  f.sql
    .prepare(
      "UPDATE jobs SET status='failed',data=json_set(data,'$.stage','parse','$.attempts',3,'$.errorCode','BAIDU_NETWORK') WHERE order_id=?",
    )
    .run(f.id);
  f.sql.prepare("UPDATE orders SET status='failed' WHERE id=?").run(f.id);
  f.sql
    .prepare(
      "UPDATE materials SET data=json_set(data,'$.documentParse',json(?)) WHERE id=?",
    )
    .run(
      JSON.stringify({
        provider: "baidu-paddle-vl",
        status: "pending",
        taskId: "existing-private-task",
        submittedAt: Date.now(),
      }),
      f.order.materials[0].id,
    );
  const recovered = await call(
    f.env,
    `/orders/${f.id}/material-preview`,
    "POST",
    { version: f.order.materialVersion },
  );
  assert.equal(recovered.status, 200);
  assert.equal(
    recovered.body.order.materialVersion,
    f.order.materialVersion + 1,
  );
  assert.equal(
    JSON.stringify(recovered.body).includes("existing-private-task"),
    false,
  );
  const raw = JSON.parse(
    String(
      f.sql
        .prepare("SELECT data FROM materials WHERE id=?")
        .get(f.order.materials[0].id)!.data,
    ),
  );
  assert.equal(raw.documentParse.taskId, "existing-private-task");
});
test("an unread material offers manual replacement while other materials remain reviewable", async () => {
  const f = await fixture();
  const m = f.order.materials[0];
  f.sql
    .prepare(
      "UPDATE materials SET parsed_text='',data=json_set(data,'$.parsed',json('false'),'$.review',json(?)) WHERE id=?",
    )
    .run(
      JSON.stringify({
        status: "pending",
        warnings: ["未识别出文字"],
        errorCode: "BAIDU_EMPTY_RESULT",
      }),
      m.id,
    );
  const current = await f.store.order(f.id);
  const bad = await call(f.env, `/orders/${f.id}/material-review`, "POST", {
    version: current.materialVersion,
    materials: decisions(current),
  });
  assert.equal(bad.status, 422);
  const fixed = await call(f.env, `/orders/${f.id}/material-review`, "POST", {
    version: current.materialVersion,
    materials: current.materials.map((x) => ({
      id: x.id,
      action: x.id === m.id ? "replace" : "confirm",
      ...(x.id === m.id ? { text: ps } : {}),
    })),
  });
  assert.equal(fixed.status, 200);
  const saved = (await f.store.order(f.id)).materials.find(
    (x) => x.id === m.id,
  )!;
  assert.equal(saved.text, ps);
  assert.equal(saved.review?.source, "manual");
});
test("generation failures cannot be reopened as parsing previews", async () => {
  const f = await fixture();
  f.sql
    .prepare(
      "UPDATE jobs SET status='failed',data=json_set(data,'$.stage','generate','$.attempts',3,'$.errorCode','TOKEN_BUDGET') WHERE order_id=?",
    )
    .run(f.id);
  f.sql.prepare("UPDATE orders SET status='failed' WHERE id=?").run(f.id);
  const response = await call(
    f.env,
    `/orders/${f.id}/material-preview`,
    "POST",
    { version: f.order.materialVersion },
  );
  assert.equal(response.status, 409);
  assert.equal(
    (await f.store.order(f.id)).materialVersion,
    f.order.materialVersion,
  );
});
