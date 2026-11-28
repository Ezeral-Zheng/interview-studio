/* eslint-disable @typescript-eslint/no-explicit-any -- API boundary fixtures. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin, other, user } from "./harness";
import { handleApi } from "../lib/api";
import { unzipSync, strFromU8 } from "fflate";
import { Store } from "../lib/store";
import { drainWorkQueue } from "../lib/work-queue";
import { extractText } from "unpdf";

test("summary can be paid without materials and delivers only sourced programme knowledge", async () => {
  const { env, sql } = setup();
  const created = await call(env, "/orders", "POST", {
    programmeId: "afa",
    productType: "summary",
    amount: 1,
  });
  assert.equal(created.status, 200);
  const o = created.body.order;
  assert.equal(o.productType, "summary");
  assert.equal(o.amount, 19.9);
  assert.equal((await call(env, `/orders/${o.id}/report`)).status, 404);
  const paid = await call(env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "summary-payment",
  });
  assert.equal(paid.status, 200);
  assert.equal(paid.body.order.status, "delivered");
  const report = paid.body.order.report;
  assert.equal(report.productType, "summary");
  assert.ok(report.summaryQuestions.length > 0);
  assert.equal(report.facts.length, 0);
  assert.equal(report.core.length, 0);
  assert.equal(report.positioning, "");
  assert.ok(report.checks.every((c: any) => c.passed));
  for (const q of report.summaryQuestions) {
    assert.ok(q.sourceIds.length);
    assert.ok(
      q.sourceIds.every((id: string) =>
        report.sources.some((s: any) => s.id === id),
      ),
    );
  }
  assert.equal(paid.body.order.materials.length, 0);
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM usage_calls").get() as any).n,
    0,
  );
  await call(env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "summary-payment",
  });
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM reports").get() as any).n,
    1,
  );
  assert.equal(
    (await call(env, `/orders/${o.id}`, "GET", undefined, other)).status,
    404,
  );
  const history = await call(env, "/orders");
  assert.equal(history.body.orders[0].productType, "summary");
  for (const endpoint of ["export", "export.pdf", "export.docx"]) {
    const response = await handleApi(
      new Request(`https://test.local/api/orders/${o.id}/${endpoint}`),
      env,
      user,
    );
    assert.equal(response.status, 200);
    const content =
      endpoint !== "export.docx"
        ? (
            await extractText(new Uint8Array(await response.arrayBuffer()), {
              mergePages: true,
            })
          ).text
        : strFromU8(
            unzipSync(new Uint8Array(await response.arrayBuffer()))[
              "word/document.xml"
            ],
          );
    assert.ok(content.includes(report.summaryQuestions[0].zh));
    assert.ok(!content.includes("个人定位"));
    assert.ok(!content.includes("中文逐字稿"));
  }
});

test("product type and summary price are validated, with separate server-side prices", async () => {
  const { env } = setup();
  assert.equal(
    (
      await call(env, "/orders", "POST", {
        programmeId: "afa",
        productType: "free",
      })
    ).status,
    400,
  );
  assert.equal(
    (await call(env, "/admin/settings", "PATCH", { summaryPrice: -1 }, admin))
      .status,
    400,
  );
  const changed = await call(
    env,
    "/admin/settings",
    "PATCH",
    { summaryPrice: 39.9 },
    admin,
  );
  assert.equal(changed.body.settings.summaryPrice, 39.9);
  const summary = (
    await call(env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  assert.equal(summary.amount, 39.9);
  const personal = (await call(env, "/orders", "POST", { programmeId: "afa" }))
    .body.order;
  assert.equal(personal.productType, "personalized");
  assert.equal(personal.amount, 99);
  assert.equal(
    (
      await call(env, `/orders/${personal.id}/pay`, "POST", {
        provider: "test",
        idempotencyKey: "still-needs-materials",
      })
    ).body.code,
    "CORE_MATERIALS_REQUIRED",
  );
});

test("summary rejects private materials and cannot be converted after creation", async () => {
  const { env } = setup();
  const o = (
    await call(env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  assert.equal(
    (
      await call(env, `/orders/${o.id}/materials`, "POST", {
        kind: "ps",
        name: "ps.txt",
        text: "Private personal statement",
      })
    ).status,
    409,
  );
  assert.equal(
    (await call(env, `/orders/${o.id}/sample-materials`, "POST", {})).status,
    409,
  );
  const changed = await call(env, `/orders/${o.id}`, "PATCH", {
    productType: "personalized",
  });
  assert.notEqual(changed.status, 200);
});

test("background summary can resume after repaired knowledge without requiring materials", async () => {
  const { env, sql } = setup();
  env.BACKGROUND_PROCESSING = "true";
  const store = new Store(env);
  await store.init();
  const programme = await store.programme("afa");
  const broken = structuredClone(programme);
  broken.questions![0].sourceIds = ["unknown-source"];
  const o = (
    await call(env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  await call(env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: o.id,
  });
  // A later administrative edit must not let invalid knowledge be published.
  await store.run(
    "UPDATE programmes SET data=? WHERE id='afa'",
    JSON.stringify(broken),
  );
  await drainWorkQueue(store);
  assert.equal(
    (await store.order(o.id)).job?.errorCode,
    "SUMMARY_KNOWLEDGE_INVALID",
  );
  await store.run(
    "UPDATE programmes SET data=? WHERE id='afa'",
    JSON.stringify(programme),
  );
  assert.equal(
    (await call(env, `/orders/${o.id}/process`, "POST", {})).status,
    200,
  );
  await drainWorkQueue(store);
  assert.equal((await store.order(o.id)).status, "delivered");
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM reports").get() as any).n,
    1,
  );
});

test("ready summary with invalid citations is blocked before any payment ledger entry", async () => {
  const { env, sql } = setup();
  const store = new Store(env);
  await store.init();
  const programme = await store.programme("afa");
  programme.questions![0].sourceIds = [];
  await store.run(
    "UPDATE programmes SET data=? WHERE id='afa'",
    JSON.stringify(programme),
  );
  const o = (
    await call(env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  const result = await call(env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: o.id,
  });
  assert.equal(result.status, 422);
  assert.equal(result.body.code, "SUMMARY_KNOWLEDGE_INVALID");
  assert.equal((await store.order(o.id)).paymentStatus, "unpaid");
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM payment_events").get() as any).n,
    0,
  );
});

test("summary with definitively insufficient knowledge is refunded at its own price", async () => {
  const { env } = setup();
  const store = new Store(env);
  await store.init();
  const programme = await store.programme("afa");
  programme.status = "insufficient";
  await store.run(
    "UPDATE programmes SET data=? WHERE id='afa'",
    JSON.stringify(programme),
  );
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES('afa','completed','{}')",
  );
  const o = (
    await call(env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  const result = await call(env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: o.id,
  });
  assert.equal(result.body.order.status, "refunded");
  assert.equal(result.body.order.paymentStatus, "test_refunded");
  assert.equal(result.body.order.refunds[0].amount, 19.9);
  assert.equal(result.body.order.report, undefined);
  assert.equal(
    (await call(env, `/orders/${o.id}/process`, "POST", {})).status,
    409,
  );
});
