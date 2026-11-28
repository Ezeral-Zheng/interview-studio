import test from "node:test";
import assert from "node:assert/strict";
import { setup, call } from "./harness";
import { Store } from "../lib/store";
import { processOrder } from "../lib/process";
import { knowledgePreparationIssues } from "../lib/knowledge-preparation";

test("new current-format summaries cannot take payment or start collection without curation capability", async () => {
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const created = await call(env, "/orders", "POST", {
    schoolId: "the-university-of-hong-kong",
    programmeName:
      "Master of Science in Electronic Commerce and Internet Computing",
    productType: "summary",
  });
  assert.equal(created.status, 200);
  const paid = await call(env, `/orders/${created.body.order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "missing-curator",
  });
  assert.equal(paid.status, 503);
  assert.equal(paid.body.code, "KNOWLEDGE_SERVICE_UNCONFIGURED");
  assert.equal(
    sql.prepare("SELECT COUNT(*) AS n FROM payment_events").get()!.n,
    0,
  );
  assert.equal(
    sql.prepare("SELECT COUNT(*) AS n FROM collections").get()!.n,
    0,
  );
});

test("an existing paid order with incomplete images records its actual blocker without recollection or low-count refund", async () => {
  const { env, sql } = setup();
  const store = new Store(env);
  await store.init();
  const p = await store.programme("tle");
  p.status = "needs_review";
  p.sources![0].images = [{ index: 1, status: "failed" }];
  await store.programmeSave(p);
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES(?,?,?)",
    p.id,
    "completed",
    JSON.stringify({ requests: 59 }),
  );
  const order = (
    await call(env, "/orders", "POST", {
      programmeId: p.id,
      productType: "summary",
    })
  ).body.order;
  await store.run(
    "UPDATE orders SET status='paid',payment_status='test_paid' WHERE id=?",
    order.id,
  );
  env.REPORT_FORMAT_VERSION = "4";
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("must reuse cache");
  };
  try {
    await processOrder(store, order.id);
  } finally {
    globalThis.fetch = fetch;
  }
  const saved = await store.order(order.id);
  assert.equal(saved.job!.errorCode, "KNOWLEDGE_IMAGE_SOURCE_MISSING");
  assert.equal(saved.status, "needs_input");
  assert.equal(saved.paymentStatus, "test_paid");
  assert.equal(saved.job!.attempts, 0);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM refunds").get()!.n, 0);
  assert.equal((await store.programme(p.id)).unavailability, undefined);
  assert.deepEqual(
    knowledgePreparationIssues(p, false).map((i) => i.code),
    ["KNOWLEDGE_READ_INCOMPLETE", "KNOWLEDGE_SERVICE_UNCONFIGURED"],
  );
  const another = (
    await call(env, "/orders", "POST", {
      programmeId: p.id,
      productType: "summary",
    })
  ).body.order;
  const blocked = await call(env, `/orders/${another.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "unread-cache",
  });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.code, "PROGRAMME_NOT_READY");
});
