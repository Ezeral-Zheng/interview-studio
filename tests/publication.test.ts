/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, payAndConfirm } from "./harness";
import { Store } from "../lib/store";
import { sampleMaterials, makeSampleReport } from "../lib/sample";
async function realFixture() {
  const { env, sql } = setup();
  env.DEEPSEEK_API_KEY = "fake-no-network";
  const store = new Store(env);
  await store.init();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  const fixtures = sampleMaterials("afa");
  for (const m of fixtures)
    await call(env, `/orders/${id}/materials`, "POST", {
      kind: m.kind,
      name: "student-" + m.kind + ".txt",
      text: m.text,
    });
  const o = await store.order(id);
  const materials = o.materials.map((m) => ({
    ...m,
    text: fixtures.find((f) => f.kind === m.kind)!.text,
  }));
  const p = await store.programme("afa");
  const report = {
    ...makeSampleReport(p, materials, o.materialVersion),
    fictional: false,
  };
  return { env, sql, store, id, report };
}
test("real provider adapter and independent audit can publish a complete checked report", async () => {
  const { env, id, report } = await realFixture(),
    original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async (_url: any, init: any) => {
    calls++;
    const payload = JSON.parse(init.body);
    const content =
      payload.tool_choice?.function?.name === "submit_report_audit"
        ? JSON.stringify({ passed: true, issues: [], needsInput: "" })
        : JSON.stringify(report);
    return Response.json({
      choices: [{ message: { content }, finish_reason: "stop" }],
      usage: { total_tokens: 1000 },
    });
  }) as typeof fetch;
  try {
    const paid = await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "checked-report",
    });
    assert.equal(paid.body.order.status, "delivered");
    assert.equal(paid.body.order.fictional, false);
    assert.ok(
      paid.body.order.report.checks.some(
        (c: any) => c.name === "模型辅助事实检查" && c.passed,
      ),
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
  }
});
for (const fence of ["refund", "input-version", "cancel"])
  test(`${fence} arriving during model work blocks final report publication`, async () => {
    const { env, id, report, store, sql } = await realFixture(),
      original = globalThis.fetch;
    globalThis.fetch = (async (_url: any, init: any) => {
      const payload = JSON.parse(init.body);
      if (payload.tool_choice?.function?.name === "submit_report_audit") {
        if (fence === "refund")
          await store.run(
            "UPDATE orders SET status='refunding' WHERE id=?",
            id,
          );
        if (fence === "input-version")
          await store.run(
            "UPDATE orders SET material_version=material_version+1,status='paid' WHERE id=?",
            id,
          );
        if (fence === "cancel")
          await store.run(
            "UPDATE jobs SET status='cancelled' WHERE order_id=?",
            id,
          );
        return Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({ passed: true, issues: [] }),
              },
              finish_reason: "stop",
            },
          ],
          usage: { total_tokens: 100 },
        });
      }
      return Response.json({
        choices: [
          {
            message: { content: JSON.stringify(report) },
            finish_reason: "stop",
          },
        ],
        usage: { total_tokens: 1000 },
      });
    }) as typeof fetch;
    try {
      const result = await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
        provider: "test",
        idempotencyKey: "fence-" + fence,
      });
      assert.equal(result.status, 200);
      assert.equal(
        (sql.prepare("SELECT COUNT(*) n FROM reports").get() as any).n,
        0,
      );
      assert.notEqual(result.body.order.status, "delivered");
    } finally {
      globalThis.fetch = original;
    }
  });
test("SQL publication predicate rejects a refund arriving after the final application check", async () => {
  const { env, id, report, sql } = await realFixture(),
    original = globalThis.fetch;
  globalThis.fetch = (async (_url: any, init: any) =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              JSON.parse(init.body).tool_choice?.function?.name ===
                "submit_report_audit"
                ? { passed: true, issues: [] }
                : report,
            ),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 100 },
    })) as typeof fetch;
  const batch = env.DB.batch.bind(env.DB);
  env.DB.batch = async (statements: any[]) => {
    if (statements[0]?.query.startsWith("INSERT OR IGNORE INTO reports"))
      sql.prepare("UPDATE orders SET status='refunding' WHERE id=?").run(id);
    return batch(statements);
  };
  try {
    await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "sql-fence",
    });
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM reports").get() as any).n,
      0,
    );
    assert.equal(
      (await call(env, `/orders/${id}`)).body.order.status,
      "refunding",
    );
  } finally {
    globalThis.fetch = original;
  }
});
test("expired worker lease is recoverable and the old runner cannot overwrite the new result", async () => {
  const { env, id, report, store, sql } = await realFixture(),
    original = globalThis.fetch;
  let release: () => void = () => {},
    started: () => void = () => {};
  const entered = new Promise<void>((resolve) => {
      started = resolve;
    }),
    blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
  let generations = 0;
  globalThis.fetch = (async (_url: any, init: any) => {
    const payload = JSON.parse(init.body);
    if (payload.tool_choice?.function?.name === "submit_report_audit")
      return Response.json({
        choices: [
          {
            message: { content: '{"passed":true,"issues":[]}' },
            finish_reason: "stop",
          },
        ],
        usage: { total_tokens: 100 },
      });
    generations++;
    if (generations === 1) {
      started();
      await blocked;
    }
    return Response.json({
      choices: [
        { message: { content: JSON.stringify(report) }, finish_reason: "stop" },
      ],
      usage: { total_tokens: 100 },
    });
  }) as typeof fetch;
  try {
    const first = payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "lease-pay",
    });
    await entered;
    const current = (await store.order(id)).job!;
    const raw = JSON.parse(
      (sql.prepare("SELECT data FROM jobs WHERE id=?").get(current.id) as any)
        .data,
    );
    raw.leaseExpiresAt = 0;
    await store.run(
      "UPDATE jobs SET data=? WHERE id=?",
      JSON.stringify(raw),
      current.id,
    );
    const recovered = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(recovered.body.order.status, "delivered");
    release();
    await first;
    const final = (await call(env, `/orders/${id}`)).body.order;
    assert.equal(final.job.status, "done");
    assert.equal(final.job.attempts, 2);
    assert.equal(final.reports.length, 1);
  } finally {
    release();
    globalThis.fetch = original;
  }
});
test("generation usage survives a later audit failure and bounds cumulative retry cost", async () => {
  const { env, id, report } = await realFixture(),
    original = globalThis.fetch;
  let generations = 0;
  globalThis.fetch = (async (_url: any, init: any) => {
    if (
      JSON.parse(init.body).tool_choice?.function?.name ===
      "submit_report_audit"
    )
      return new Response("provider unavailable", { status: 503 });
    generations++;
    return Response.json({
      choices: [
        { message: { content: JSON.stringify(report) }, finish_reason: "stop" },
      ],
      usage: { total_tokens: 25000 },
    });
  }) as typeof fetch;
  try {
    await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "usage-before-audit",
    });
    for (let i = 0; i < 3; i++)
      await call(env, `/orders/${id}/process`, "POST", {});
    const o = (await call(env, `/orders/${id}`)).body.order;
    assert.equal(generations, 1);
    assert.equal(o.job.tokens, 25000);
    assert.equal(o.job.reservedTokens, 15000);
    assert.match(o.job.error, /预算/);
    assert.equal(o.report, undefined);
  } finally {
    globalThis.fetch = original;
  }
});
test("malformed provider report cannot publish or reach the model audit", async () => {
  const { env, id, report } = await realFixture(),
    original = globalThis.fetch;
  let auditCalls = 0;
  delete (report as any).gaps;
  globalThis.fetch = (async (_url: any, init: any) => {
    if (
      JSON.parse(init.body).tool_choice?.function?.name ===
      "submit_report_audit"
    ) {
      auditCalls++;
      return Response.json({
        choices: [
          {
            message: { content: '{"passed":true,"issues":[]}' },
            finish_reason: "stop",
          },
        ],
        usage: { total_tokens: 100 },
      });
    }
    return Response.json({
      choices: [
        { message: { content: JSON.stringify(report) }, finish_reason: "stop" },
      ],
      usage: { total_tokens: 1000 },
    });
  }) as typeof fetch;
  try {
    const result = await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "invalid-schema",
    });
    assert.equal(result.body.order.status, "failed");
    assert.equal(result.body.order.report, undefined);
    assert.match(result.body.order.job.error, /字段|结构/);
    assert.equal(auditCalls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("in-flight usage reservations survive refund cancellation and a replacement lease", async () => {
  const { env, id, report } = await realFixture(),
    original = globalThis.fetch;
  let entered: () => void = () => {},
    release: () => void = () => {};
  const started = new Promise<void>((r) => {
      entered = r;
    }),
    blocked = new Promise<void>((r) => {
      release = r;
    });
  let generations = 0,
    audits = 0;
  globalThis.fetch = (async (_url: any, init: any) => {
    if (
      JSON.parse(init.body).tool_choice?.function?.name ===
      "submit_report_audit"
    ) {
      audits++;
      return Response.json({
        choices: [
          {
            message: { content: '{"passed":true,"issues":[]}' },
            finish_reason: "stop",
          },
        ],
        usage: { total_tokens: 1000 },
      });
    }
    generations++;
    if (generations === 1) {
      entered();
      await blocked;
    }
    return Response.json({
      choices: [
        { message: { content: JSON.stringify(report) }, finish_reason: "stop" },
      ],
      usage: { total_tokens: 30000 },
    });
  }) as typeof fetch;
  try {
    const first = payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "usage-refund-lease",
    });
    await started;
    const refund = (
      await call(env, `/orders/${id}/refund`, "POST", {
        reason: "暂停后协商恢复",
      })
    ).body.order.refunds[0];
    const adminIdentity = {
      userId: "admin",
      email: "admin@test.local",
      displayName: "Admin",
    };
    await call(
      env,
      `/admin/refunds/${refund.id}`,
      "POST",
      { action: "reject", note: "恢复服务，保留已发起的调用预算" },
      adminIdentity,
    );
    release();
    await first;
    const o = (await call(env, `/orders/${id}`)).body.order;
    assert.equal(generations, 2);
    assert.equal(audits, 0);
    assert.equal(o.job.tokens, 60000);
    assert.equal(o.status, "needs_input");
    assert.equal(o.job.errorCode, "TOKEN_BUDGET");
    assert.equal(o.report, undefined);
  } finally {
    release();
    globalThis.fetch = original;
  }
});

test("SQL publication rejects an outbox lease that expires after application checks", async () => {
  const { env, id, report, sql, store } = await realFixture();
  env.BACKGROUND_PROCESSING = "true";
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: any, init: any) =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              JSON.parse(init.body).tool_choice?.function?.name ===
                "submit_report_audit"
                ? { passed: true, issues: [] }
                : report,
            ),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 100 },
    })) as typeof fetch;
  const batch = env.DB.batch.bind(env.DB);
  env.DB.batch = async (statements: any[]) => {
    if (statements[0]?.query.startsWith("INSERT OR IGNORE INTO reports"))
      sql
        .prepare("UPDATE work_queue SET lease_until=0 WHERE order_id=?")
        .run(id);
    return batch(statements);
  };
  try {
    await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "outbox-final-fence",
    });
    const { drainWorkQueue } = await import("../lib/work-queue");
    await drainWorkQueue(store);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM reports").get()!.n, 0);
    assert.notEqual((await store.order(id)).status, "delivered");
  } finally {
    globalThis.fetch = original;
  }
});
