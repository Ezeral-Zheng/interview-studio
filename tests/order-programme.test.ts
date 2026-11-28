import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, other, admin } from "./harness";
import { filterSchools } from "../lib/schools";
const stanford = filterSchools("us", "Stanford")[0],
  polyu = filterSchools("hk", "PolyU")[0];
test("schools and Other programme are saved without pre-approval; equivalent inputs share a library", async () => {
  const { env, sql } = setup();
  const body = { schoolId: stanford.id, programmeName: "MS in Statistics" };
  const a = await call(env, "/orders", "POST", body),
    b = await call(
      env,
      "/orders",
      "POST",
      { ...body, programmeName: " ms  IN statistics " },
      other,
    );
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(a.body.order.programmeId, b.body.order.programmeId);
  assert.equal(a.body.order.school, "斯坦福大学");
  assert.equal(a.body.order.programmeName, "MS in Statistics");
  const p = (
    await call(
      env,
      "/admin/programmes/" + a.body.order.programmeId,
      "GET",
      undefined,
      admin,
    )
  ).body.programme;
  assert.equal(p.status, "accepted");
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM collections").get()!.n, 0);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM feedbacks").get()!.n, 0);
});
test("invalid schools, blank Other names, school/programme mismatches and anonymous requests are rejected", async () => {
  const { env } = setup();
  for (const b of [
    { schoolId: "fake", programmeName: "MS" },
    { schoolId: stanford.id, programmeName: " " },
    { schoolId: stanford.id, programmeId: "afa" },
  ])
    assert.equal((await call(env, "/orders", "POST", b)).status, 400);
  assert.equal(
    (
      await call(
        env,
        "/orders",
        "POST",
        { schoolId: stanford.id, programmeName: "MS" },
        null,
      )
    ).status,
    401,
  );
  const reuse = await call(env, "/orders", "POST", {
    schoolId: polyu.id,
    programmeName: "MSc in Accounting and Finance Analytics",
  });
  assert.equal(reuse.body.order.programmeId, "afa");
});
test("no matching interview knowledge refunds the first test payment and blocks later purchases", async () => {
  const { env, sql } = setup();
  env.TIKHUB_API_KEY = "fake-only";
  const original = globalThis.fetch;
  let searches = 0;
  globalThis.fetch = async () => {
    searches++;
    return Response.json({ code: 200, data: { items: [] } });
  };
  try {
    for (let i = 0; i < 2; i++) {
      const created = await call(env, "/orders", "POST", {
        schoolId: stanford.id,
        programmeName: "MS in Statistics",
      });
      if (i === 1) {
        assert.equal(created.status, 409);
        assert.equal(created.body.code, "PROGRAMME_UNAVAILABLE");
        break;
      }
      const id = created.body.order.id;
      await call(env, `/orders/${id}/sample-materials`, "POST", {});
      const paid = await call(env, `/orders/${id}/pay`, "POST", {
        provider: "test",
        idempotencyKey: "no-interviews-" + i,
      });
      assert.equal(paid.body.order.status, "refunded");
      assert.equal(paid.body.order.paymentStatus, "test_refunded");
      assert.equal(paid.body.order.report, undefined);
      assert.equal(paid.body.order.refunds.length, 1);
      assert.equal(paid.body.order.refunds[0].status, "test_refunded");
      assert.equal(paid.body.order.job.status, "cancelled");
      assert.equal(
        (await call(env, `/orders/${id}/process`, "POST", {})).status,
        409,
      );
      const payment = sql
        .prepare("SELECT status FROM payment_events WHERE order_id=?")
        .get(id);
      assert.equal(payment!.status, "test_refunded");
    }
    assert.equal(searches, 2);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM refunds").get()!.n, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("waiting orders are automatically refunded when the shared first collection ends empty", async () => {
  const { env } = setup();
  env.TIKHUB_API_KEY = "fake-only";
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const id = (
      await call(env, "/orders", "POST", {
        schoolId: stanford.id,
        programmeName: "MS in Statistics",
      })
    ).body.order.id;
    await call(env, `/orders/${id}/sample-materials`, "POST", {});
    ids.push(id);
  }
  let entered!: () => void, release!: () => void;
  const started = new Promise<void>((r) => {
      entered = r;
    }),
    blocked = new Promise<void>((r) => {
      release = r;
    });
  const original = globalThis.fetch;
  let searches = 0;
  globalThis.fetch = async () => {
    searches++;
    entered();
    await blocked;
    return Response.json({ code: 200, data: { items: [] } });
  };
  try {
    const first = call(env, `/orders/${ids[0]}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "waiting-empty-first",
    });
    await started;
    const waiting = await call(env, `/orders/${ids[1]}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "waiting-empty-second",
    });
    assert.equal(waiting.body.order.job.errorCode, "KNOWLEDGE_WAITING");
    release();
    assert.equal((await first).body.order.status, "refunded");
    const second = (await call(env, `/orders/${ids[1]}`)).body.order;
    assert.equal(second.status, "refunded");
    assert.equal(second.refunds.length, 1);
    assert.equal(searches, 2);
  } finally {
    release();
    globalThis.fetch = original;
  }
});

test("collection configuration failure is not reported as a completed empty search or refund", async () => {
  const { env } = setup();
  const id = (
    await call(env, "/orders", "POST", {
      schoolId: stanford.id,
      programmeName: "MS in Statistics",
    })
  ).body.order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const result = await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "no-key",
  });
  assert.equal(result.body.order.job.errorCode, "COLLECTION_NOT_CONFIGURED");
  assert.equal(result.body.order.refunds.length, 0);
  assert.equal(result.body.order.paymentStatus, "test_paid");
});

test("without a real refund provider, real-paid records request a refund and never claim money was returned", async () => {
  const { env, sql } = setup();
  env.TIKHUB_API_KEY = "fake-only";
  const id = (
    await call(env, "/orders", "POST", {
      schoolId: stanford.id,
      programmeName: "MS in Statistics",
    })
  ).body.order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const row = sql.prepare("SELECT data FROM orders WHERE id=?").get(id)!;
  const data = JSON.parse(String(row.data));
  data.testMode = false;
  sql
    .prepare(
      "UPDATE orders SET payment_status='paid',status='paid',data=? WHERE id=?",
    )
    .run(JSON.stringify(data), id);
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({ code: 200, data: { items: [] } });
  try {
    const result = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(result.body.order.status, "refunding");
    assert.equal(result.body.order.paymentStatus, "paid");
    assert.equal(result.body.order.refunds[0].status, "requested");
    assert.match(result.body.order.refunds[0].note, /尚未接通/);
  } finally {
    globalThis.fetch = original;
  }
});
