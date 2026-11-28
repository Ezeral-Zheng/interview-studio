import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, confirmParsedMaterials } from "./harness";
import { Store } from "../lib/store";
import { drainWorkQueue } from "../lib/work-queue";
async function paidFixture() {
  const fixture = setup();
  fixture.env.BACKGROUND_PROCESSING = "true";
  const id = (
    await call(fixture.env, "/orders", "POST", { programmeId: "afa" })
  ).body.order.id;
  await call(fixture.env, `/orders/${id}/sample-materials`, "POST", {});
  const result = await call(fixture.env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: id,
  });
  return { ...fixture, id, result, store: new Store(fixture.env) };
}
test("paid work is durable without waitUntil and a restarted worker delivers it once", async () => {
  const { store, id, result, sql } = await paidFixture();
  assert.equal(result.body.order.status, "paid");
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM work_queue").get()!.n, 1);
  await Promise.all([
    drainWorkQueue(store),
    drainWorkQueue(new Store(store.env)),
  ]);
  assert.equal((await store.order(id)).status, "delivered");
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM reports").get()!.n, 1);
});
import {
  programmeCatalogue,
  normalizeProgrammeTitle,
} from "../lib/programme-catalogue";
import { officialAbbreviationsForProgramme } from "../lib/programme-abbreviations";
test("catalogue, expanded full title and unique official abbreviation share canonical knowledge", async () => {
  const { env } = setup();
  const entry = programmeCatalogue.find((p) => {
    const aliases =
      officialAbbreviationsForProgramme(p.id)?.programmeAbbreviations || [];
    return aliases.some(
      (a) =>
        a.length >= 4 &&
        programmeCatalogue.filter(
          (e) =>
            e.schoolId === p.schoolId &&
            (
              officialAbbreviationsForProgramme(e.id)?.programmeAbbreviations ||
              []
            ).some(
              (b) => normalizeProgrammeTitle(b) === normalizeProgrammeTitle(a),
            ),
        ).length === 1,
    );
  })!;
  const alias = officialAbbreviationsForProgramme(
    entry.id,
  )!.programmeAbbreviations.find(
    (a) =>
      a.length >= 4 &&
      programmeCatalogue.filter(
        (e) =>
          e.schoolId === entry.schoolId &&
          (
            officialAbbreviationsForProgramme(e.id)?.programmeAbbreviations ||
            []
          ).some(
            (b) => normalizeProgrammeTitle(b) === normalizeProgrammeTitle(a),
          ),
      ).length === 1,
  )!;
  const first = await call(env, "/orders", "POST", {
    schoolId: entry.schoolId,
    catalogueId: entry.id,
  });
  const second = await call(env, "/orders", "POST", {
    schoolId: entry.schoolId,
    programmeName: alias,
  });
  assert.equal(first.status, 200);
  assert.equal(second.body.order.programmeId, first.body.order.programmeId);
});
import { handleApi } from "../lib/api";
import { runMaintenance } from "../lib/maintenance";
test("maintenance requires a strong bearer independently of email login and origin", async () => {
  const { env } = setup();
  env.AUTH_MODE = "email";
  env.MAINTENANCE_TOKEN = "a".repeat(40);
  const request = (token: string, path = "/api/internal/maintenance") =>
    handleApi(
      new Request("https://test.local" + path, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      }),
      env,
      null,
    );
  assert.equal((await request("bad")).status, 401);
  assert.equal((await request(env.MAINTENANCE_TOKEN)).status, 200);
  assert.equal(
    (await request(env.MAINTENANCE_TOKEN, "/api/orders")).status,
    403,
  );
  env.MAINTENANCE_TOKEN = "short";
  assert.equal((await request("short")).status, 503);
});
test("retention erases original, parse cache and all embedded text while preserving delivered report", async () => {
  const { store, id, objects, sql } = await paidFixture();
  await drainWorkQueue(store);
  const row = sql
    .prepare(
      "SELECT id,object_key,data FROM materials WHERE order_id=? LIMIT 1",
    )
    .get(id)!;
  const metadata = {
    ...JSON.parse(String(row.data)),
    createdAt: "2020-01-01T00:00:00.000Z",
    text: "private-secret",
    documentParse: { text: "private-secret" },
  };
  await store.run(
    "UPDATE materials SET data=? WHERE id=?",
    JSON.stringify(metadata),
    row.id,
  );
  objects.set(
    String(row.object_key) + ".parsed.json",
    new TextEncoder().encode("private-secret"),
  );
  await runMaintenance(store);
  const cleaned = sql
    .prepare("SELECT data,parsed_text FROM materials WHERE id=?")
    .get(row.id)!;
  assert.equal(cleaned.parsed_text, null);
  assert.equal(String(cleaned.data).includes("private-secret"), false);
  assert.equal(JSON.parse(String(cleaned.data)).parsed, false);
  assert.ok(JSON.parse(String(cleaned.data)).expiredAt);
  assert.equal(objects.has(String(row.object_key)), false);
  assert.equal(objects.has(String(row.object_key) + ".parsed.json"), false);
  assert.ok((await store.order(id)).report);
});
import { unzipSync, strFromU8 } from "fflate";
import { other, admin } from "./harness";
test("DOCX export is a genuine sourced bilingual OpenXML document, owner scoped and version scoped", async () => {
  const { env, store, id } = await paidFixture();
  await drainWorkQueue(store);
  const order = await store.order(id);
  const res = await handleApi(
    new Request(
      `https://test.local/api/orders/${id}/export.docx?version=${order.materialVersion}`,
    ),
    env,
    { userId: "u1", email: "student@test.local", displayName: "Student" },
  );
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Content-Type")!, /wordprocessingml/);
  const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
  assert.ok(zip["[Content_Types].xml"]);
  const document = strFromU8(zip["word/document.xml"]);
  const rels = strFromU8(zip["word/_rels/document.xml.rels"]);
  for (const text of [
    order.report!.core[0].english,
    order.report!.core[0].chinese,
    "六、练习计划",
    order.report!.extensions[0].intent,
  ])
    assert.ok(
      document.includes(
        text
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;"),
      ),
    );
  assert.ok(!document.includes("检查记录"));
  assert.ok(!document.includes("知识库版本"));
  assert.match(document, /<w:hyperlink/);
  assert.ok(rels.includes("xiaohongshu.com"));
  assert.equal(
    (await call(env, `/orders/${id}/export.docx`, "GET", undefined, other))
      .status,
    404,
  );
  assert.equal(
    (await call(env, `/orders/${id}/export.docx?version=999`)).status,
    404,
  );
  const adminRes = await handleApi(
    new Request(`https://test.local/api/orders/${id}/export.docx`),
    env,
    admin,
  );
  assert.equal(adminRes.status, 200);
});
import { reserveUsage } from "../lib/usage";
import { ensureJob } from "../lib/process";
test("cumulative order token reservations include previous revisions and uncertain calls", async () => {
  const { store, id, sql } = await paidFixture();
  const job = await ensureJob(store, id);
  await store.run(
    "UPDATE jobs SET status='running',data=json_set(data,'$.leaseToken','budget-lease','$.leaseExpiresAt',?) WHERE id=?",
    Date.now() + 60000,
    job.id,
  );
  for (let v = 1; v <= 5; v++)
    await store.run(
      "INSERT INTO usage_calls(id,job_id,order_id,version,kind,reserved_tokens,status,created_at) VALUES(?,?,?,?,?,30000,'reserved',?)",
      `previous-${v}`,
      job.id,
      id,
      -v,
      "generate",
      new Date().toISOString(),
    );
  await reserveUsage(
    store,
    job.id,
    id,
    (await store.order(id)).materialVersion,
    "budget-lease",
    "generate",
  );
  await assert.rejects(
    reserveUsage(
      store,
      job.id,
      id,
      (await store.order(id)).materialVersion,
      "budget-lease",
      "audit",
    ),
    /预算/,
  );
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM usage_calls").get()!.n, 6);
});
test("ready knowledge records actual reuse without a TikHub request", async () => {
  const { store, sql } = await paidFixture();
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("ready library must not call providers");
  };
  try {
    await drainWorkQueue(store);
  } finally {
    globalThis.fetch = original;
  }
  const usage = sql
    .prepare(
      "SELECT cache_hit,programme_id,knowledge_version FROM knowledge_usage",
    )
    .get()!;
  assert.equal(usage.cache_hit, 1);
  assert.equal(usage.programme_id, "afa");
});
test("owner history is paginated and light; readiness and real cache metrics require admin", async () => {
  const { env, store, id } = await paidFixture();
  await drainWorkQueue(store);
  for (let i = 0; i < 2; i++)
    await call(env, "/orders", "POST", { programmeId: "tle" });
  const history = await call(env, "/orders?limit=2");
  assert.equal(history.status, 200);
  assert.equal(history.body.orders.length, 2);
  assert.ok(history.body.nextCursor);
  for (const order of history.body.orders) {
    assert.deepEqual(order.materials, []);
    assert.equal(order.reports, undefined);
    assert.equal(order.report, undefined);
  }
  const second = await call(
    env,
    "/orders?limit=2&cursor=" + history.body.nextCursor,
  );
  assert.equal(second.body.orders.length, 1);
  assert.equal(second.body.orders[0].id, id);
  assert.equal(
    (await call(env, "/orders", "GET", undefined, other)).body.orders.length,
    0,
  );
  assert.equal((await call(env, "/admin/readiness")).status, 403);
  const readiness = await call(
    env,
    "/admin/readiness",
    "GET",
    undefined,
    admin,
  );
  assert.equal(readiness.status, 200);
  assert.equal(readiness.body.cacheMetrics.hits, 1);
  assert.equal(readiness.body.readiness.checks.model.healthy, null);
  assert.equal(JSON.stringify(readiness.body).includes("test-secret"), false);
});
import { programmeCatalogue as catalogue } from "../lib/programme-catalogue";
test("shared parent abbreviations and degree labels cannot merge catalogue streams", async () => {
  const { env } = setup();
  const ids = [
    "catalogue-74e60d9283aefc860e4a",
    "catalogue-6f681a275361e20b1e13",
  ];
  const entries = ids.map((id) => catalogue.find((p) => p.id === id)!);
  const orders = await Promise.all(
    entries.map((p) =>
      call(env, "/orders", "POST", { schoolId: p.schoolId, catalogueId: p.id }),
    ),
  );
  assert.notEqual(
    orders[0].body.order.programmeId,
    orders[1].body.order.programmeId,
  );
  const generic = await call(env, "/orders", "POST", {
    schoolId: entries[0].schoolId,
    programmeName: "MA",
  });
  assert.ok(
    orders.every(
      (result) =>
        result.body.order.programmeId !== generic.body.order.programmeId,
    ),
  );
  const parentAlias = officialAbbreviationsForProgramme(entries[0].id)!
    .programmeAbbreviations[0];
  const parent = await call(env, "/orders", "POST", {
    schoolId: entries[0].schoolId,
    programmeName: parentAlias,
  });
  assert.ok(
    orders.every(
      (result) =>
        result.body.order.programmeId !== parent.body.order.programmeId,
    ),
  );
});
test("shared collection waiting preserves attempts and refunds both orders when too few questions are found", async () => {
  const { env, sql } = setup();
  env.BACKGROUND_PROCESSING = "true";
  env.TIKHUB_API_KEY = "fake-only";
  const entry = catalogue.find(
    (p) => p.id === "catalogue-74e60d9283aefc860e4a",
  )!;
  const ids: string[] = [];
  for (let i = 0; i < 2; i++) {
    const result = await call(env, "/orders", "POST", {
      schoolId: entry.schoolId,
      catalogueId: entry.id,
    });
    const id = result.body.order.id;
    await call(env, `/orders/${id}/sample-materials`, "POST", {});
    await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: id,
    });
    ids.push(id);
  }
  const store = new Store(env),
    original = globalThis.fetch;
  let release!: () => void, entered!: () => void;
  const blocked = new Promise<void>((r) => (release = r)),
    started = new Promise<void>((r) => (entered = r));
  const noteIds = Array.from(
    { length: 3 },
    (_, i) => "1234567890abcdef1234567" + i,
  );
  let requests = 0;
  globalThis.fetch = async (value) => {
    requests++;
    const url = new URL(String(value));
    if (url.pathname.endsWith("search_notes")) {
      entered();
      await blocked;
      return Response.json({
        code: 200,
        data: { items: noteIds.map((id) => ({ id, title: "面经" })) },
      });
    }
    const programme = await store.programme(
      (await store.order(ids[0])).programmeId,
    );
    return Response.json({
      code: 200,
      data: {
        id: url.searchParams.get("note_id"),
        title: programme.school + " " + programme.name + " 面经",
        desc: "面试自我介绍。Why申请动机。项目经历和Python工具。",
      },
    });
  };
  try {
    const first = drainWorkQueue(store, 1);
    await started;
    assert.equal(
      sql
        .prepare("SELECT json_extract(data,'$.requests') n FROM collections")
        .get()!.n,
      1,
    );
    await drainWorkQueue(new Store(env), 1);
    const waiting = await store.order(ids[1]);
    assert.equal(waiting.job!.status, "pending");
    assert.equal(waiting.job!.attempts, 0);
    assert.equal(waiting.job!.errorCode, "KNOWLEDGE_WAITING");
    release();
    await first;
    await store.run(
      "UPDATE jobs SET data=json_remove(data,'$.nextRunAt') WHERE order_id=?",
      ids[1],
    );
    await store.run(
      "UPDATE work_queue SET next_run_at=0 WHERE order_id=?",
      ids[1],
    );
    await drainWorkQueue(new Store(env), 1);
    assert.equal((await store.order(ids[0])).status, "refunded");
    assert.equal((await store.order(ids[1])).status, "refunded");
    assert.equal(requests, 5);
    const usages = sql
      .prepare(
        "SELECT order_id,cache_hit FROM knowledge_usage ORDER BY cache_hit",
      )
      .all();
    assert.equal(usages.length, 0);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM refunds").get()!.n, 2);
  } finally {
    release();
    globalThis.fetch = original;
  }
});
test("expired collection claims retain billed request count and cannot publish a late response", async () => {
  const { env, sql } = setup();
  env.TIKHUB_API_KEY = "fake";
  const store = new Store(env);
  await store.init();
  const programme = (
    await call(env, "/orders", "POST", {
      schoolId: catalogue[0].schoolId,
      programmeName: "Unique late collection",
    })
  ).body.order.programmeId;
  const { collectProgramme } = await import("../lib/collection");
  const { expireCollections } = await import("../lib/maintenance");
  let release!: () => void, entered!: () => void;
  const blocked = new Promise<void>((r) => (release = r)),
    started = new Promise<void>((r) => (entered = r));
  const pending = collectProgramme(
    store,
    await store.programme(programme),
    "admin",
    async () => {
      entered();
      await blocked;
      return Response.json({ code: 200, data: { items: [] } });
    },
  );
  await started;
  await store.run(
    "UPDATE collections SET data=json_set(data,'$.startedAt','2020-01-01T00:00:00.000Z') WHERE programme_id=?",
    programme,
  );
  assert.equal(await expireCollections(store), 0); // A live heartbeat outlives the old total-duration cap.
  await store.run(
    "UPDATE collections SET data=json_set(data,'$.heartbeatAt','2020-01-01T00:00:00.000Z') WHERE programme_id=?",
    programme,
  );
  assert.equal(await expireCollections(store), 1);
  release();
  await assert.rejects(pending, /终止/);
  const row = sql
    .prepare("SELECT status,data FROM collections WHERE programme_id=?")
    .get(programme)!;
  assert.equal(row.status, "failed");
  assert.equal(JSON.parse(String(row.data)).requests, 1);
  assert.equal((await store.programme(programme)).status, "needs_review");
});
test("expired raw material cannot silently be reused for a revision", async () => {
  const { store, env, id } = await paidFixture();
  await drainWorkQueue(store);
  await store.run(
    "UPDATE materials SET data=json_set(data,'$.createdAt','2020-01-01T00:00:00.000Z') WHERE order_id=?",
    id,
  );
  const { expireMaterials } = await import("../lib/maintenance");
  await expireMaterials(store);
  await call(env, `/orders/${id}/revise`, "POST", {});
  const rejected = await call(env, `/orders/${id}/process`, "POST", {});
  assert.equal(rejected.status, 409);
  assert.equal(rejected.body.code, "MATERIAL_EXPIRED");
  await drainWorkQueue(store);
  const order = await store.order(id);
  assert.equal(order.status, "paid");
  assert.equal(order.awaitingMaterials, true);
  assert.equal(order.job!.status, "done");
  assert.equal(order.reports!.length, 1);
});
test("rejected refunds restore cancelled outbox work for a resumable paid job", async () => {
  const { env, store, id } = await paidFixture();
  await ensureJob(store, id);
  await call(env, `/orders/${id}/refund`, "POST", {
    reason: "Before processing",
  });
  const { recoverWork } = await import("../lib/work-queue");
  await recoverWork(store);
  const refund = (await store.order(id)).refunds![0];
  await call(
    env,
    `/admin/refunds/${refund.id}`,
    "POST",
    { action: "reject", note: "恢复已确认的订单" },
    admin,
  );
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).status, "delivered");
});
import {
  maintenanceOptions,
  maintenanceRequest,
} from "../scripts/run-maintenance.mjs";
test("maintenance companion rejects public HTTP, argv credentials and redirects without forwarding bearer", async () => {
  const token = "local-test-only-" + "a".repeat(32);
  assert.throws(() =>
    maintenanceOptions(["--url", "http://example.com"], {
      MAINTENANCE_TOKEN: token,
    }),
  );
  assert.throws(() =>
    maintenanceOptions(["--token", token], { MAINTENANCE_TOKEN: token }),
  );
  const options = maintenanceOptions(
    ["--url", "http://127.0.0.1:5178", "--interval", "30000"],
    { MAINTENANCE_TOKEN: token },
  );
  let requestInit: RequestInit | undefined;
  await maintenanceRequest(options, (async (
    _url: unknown,
    init: RequestInit,
  ) => {
    requestInit = init;
    return Response.json({ completedAt: "now" });
  }) as typeof fetch);
  assert.equal(requestInit!.redirect, "error");
  assert.equal(
    new Headers(requestInit!.headers).get("Authorization"),
    "Bearer " + token,
  );
  assert.equal(options.url.pathname, "/api/internal/maintenance");
});

test("legacy synchronous shared-knowledge waits preserve the attempt budget through three retries", async () => {
  const { env } = setup();
  assert.equal(env.BACKGROUND_PROCESSING, undefined);
  const store = new Store(env);
  await store.init();
  const ready = await store.programme("afa");
  await store.programmeSave({ ...ready, status: "collecting" });
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES(?,'running',?)",
    ready.id,
    JSON.stringify({ startedAt: new Date().toISOString(), requests: 1 }),
  );
  const id = (await call(env, "/orders", "POST", { programmeId: ready.id }))
    .body.order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error(
      "waiting for an existing shared collection must not call providers",
    );
  };
  try {
    const first = await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "legacy-knowledge-wait",
    });
    assert.equal(first.body.order.job.errorCode, "KNOWLEDGE_WAITING");
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await call(env, `/orders/${id}/process`, "POST", {});
      assert.equal(result.body.order.status, "needs_input");
      assert.equal(result.body.order.job.errorCode, "KNOWLEDGE_WAITING");
    }
    const waitingAttempts = (await store.order(id)).job!.attempts;
    await store.programmeSave(ready);
    await store.run(
      "UPDATE collections SET status='completed' WHERE programme_id=?",
      ready.id,
    );
    const resumed = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(resumed.body.order.status, "delivered");
    assert.equal(waitingAttempts, 0);
    assert.equal(resumed.body.order.job.attempts, 1);
  } finally {
    globalThis.fetch = original;
  }
});

for (const concurrent of [false, true])
  test(`refund rejection resumes paid outbox before any job exists${concurrent ? " with concurrent rejection" : ""}`, async () => {
    const { env, store, id, sql } = await paidFixture();
    assert.equal((await store.order(id)).job, undefined);
    await call(env, `/orders/${id}/refund`, "POST", {
      reason: "Refund before the worker starts",
    });
    const { recoverWork } = await import("../lib/work-queue");
    await recoverWork(store);
    assert.equal(
      sql.prepare("SELECT status FROM work_queue WHERE order_id=?").get(id)!
        .status,
      "cancelled",
    );
    const refund = (await store.order(id)).refunds![0];
    const reject = () =>
      call(
        env,
        `/admin/refunds/${refund.id}`,
        "POST",
        { action: "reject", note: "Resume paid work" },
        admin,
      );
    const results = concurrent
      ? await Promise.all([reject(), reject()])
      : [await reject()];
    assert.ok(results.some((result) => result.status === 200));
    assert.ok(results.every((result) => [200, 409].includes(result.status)));
    await recoverWork(store);
    await drainWorkQueue(store);
    const delivered = await store.order(id);
    assert.equal(delivered.status, "delivered");
    assert.equal(delivered.job!.attempts, 1);
    assert.equal(delivered.reports!.length, 1);
  });

test("school-only names are rejected as programme aliases while actual AFA aliases reuse knowledge", async () => {
  const { env, sql } = setup();
  const schoolId = "the-hong-kong-polytechnic-university";
  for (const programmeName of [
    "理大",
    "港理工",
    "PolyU",
    "香港理工大学",
    "The Hong Kong Polytechnic University",
  ]) {
    const result = await call(env, "/orders", "POST", {
      schoolId,
      programmeId: "other",
      programmeName,
    });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_PROGRAMME");
  }
  for (const programmeName of ["AFA", "会计及金融分析"]) {
    const result = await call(env, "/orders", "POST", {
      schoolId,
      programmeId: "other",
      programmeName,
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.order.programmeId, "afa");
  }
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM collections").get()!.n, 0);
});

for (const firstAction of ["approve", "reject"])
  test(`concurrent ${firstAction}/refund decision cannot resume a refunded order`, async () => {
    const { env, store, id } = await paidFixture();
    await call(env, `/orders/${id}/refund`, "POST", {
      reason: "Concurrent refund review",
    });
    const { recoverWork } = await import("../lib/work-queue");
    await recoverWork(store);
    const refund = (await store.order(id)).refunds![0];
    const decide = (action: string) =>
      call(
        env,
        `/admin/refunds/${refund.id}`,
        "POST",
        { action, note: "Concurrent operator decision" },
        admin,
      );
    const decisions = await Promise.all([
      decide(firstAction),
      decide(firstAction === "approve" ? "reject" : "approve"),
    ]);
    assert.ok(decisions.every((result) => [200, 409].includes(result.status)));
    await recoverWork(store);
    await drainWorkQueue(store);
    const current = await store.order(id);
    if (current.refunds![0].status === "rejected") {
      assert.equal(current.paymentStatus, "test_paid");
      assert.equal(current.status, "delivered");
      assert.equal(current.reports!.length, 1);
    } else {
      assert.equal(current.refunds![0].status, "test_refunded");
      assert.equal(current.paymentStatus, "test_refunded");
      assert.equal(current.status, "refunded");
      assert.equal(current.report, undefined);
      assert.equal(current.job, undefined);
    }
  });

test("refund rejection invalidates a cancelled worker's unexpired outbox lease before resuming", async () => {
  const { env, store, id } = await paidFixture();
  await ensureJob(store, id);
  const version = (await store.order(id)).materialVersion;
  await store.run(
    "UPDATE work_queue SET status='running',lease_token='previous-worker',lease_until=? WHERE order_id=?",
    Date.now() + 600000,
    id,
  );
  const { assertWorkLease } = await import("../lib/work-queue");
  const previous = { orderId: id, version, token: "previous-worker" };
  await assertWorkLease(store, previous);
  await call(env, `/orders/${id}/refund`, "POST", {
    reason: "Cancel the in-flight worker",
  });
  const refund = (await store.order(id)).refunds![0];
  assert.equal(
    (
      await call(
        env,
        `/admin/refunds/${refund.id}`,
        "POST",
        { action: "reject", note: "Resume with a fresh claim" },
        admin,
      )
    ).status,
    200,
  );
  await assert.rejects(assertWorkLease(store, previous), /租约/);
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).status, "delivered");
});

for (const scenario of [
  { name: "before job creation", pendingJob: false, secondRefund: false },
  { name: "with a pending job", pendingJob: true, secondRefund: false },
  {
    name: "during a later refund request",
    pendingJob: true,
    secondRefund: true,
  },
])
  test(`losing stale refund rejection preserves a newly claimed outbox lease ${scenario.name}`, async () => {
    const { env, store, id, sql } = await paidFixture();
    if (scenario.secondRefund) await ensureJob(store, id);
    await call(env, `/orders/${id}/refund`, "POST", {
      reason: "Review before worker creation",
    });
    const { recoverWork, assertWorkLease } = await import("../lib/work-queue");
    await recoverWork(store);
    const order = await store.order(id),
      refund = order.refunds![0];
    let release!: () => void, entered!: () => void;
    const blocked = new Promise<void>((resolve) => (release = resolve));
    const started = new Promise<void>((resolve) => (entered = resolve));
    const batch = env.DB.batch.bind(env.DB);
    let paused = false;
    env.DB.batch = async (statements: { query: string; args: unknown[] }[]) => {
      if (
        !paused &&
        statements[0]?.query.startsWith("UPDATE refunds SET status=") &&
        statements[0]?.args[0] === "rejected"
      ) {
        paused = true;
        entered();
        await blocked;
      }
      return batch(statements);
    };
    const reject = () =>
      call(
        env,
        `/admin/refunds/${refund.id}`,
        "POST",
        { action: "reject", note: "Review payment" },
        admin,
      );
    const loser = reject();
    try {
      await started;
      assert.equal((await reject()).status, 200);
      await store.run(
        "UPDATE work_queue SET status='running',lease_token='new-worker',lease_until=? WHERE order_id=?",
        Date.now() + 600000,
        id,
      );
      if (scenario.pendingJob) await ensureJob(store, id);
      if (scenario.secondRefund)
        await call(env, `/orders/${id}/refund`, "POST", {
          reason: "A later refund must stay pending",
        });
      const beforeOrder = sql
        .prepare("SELECT * FROM orders WHERE id=?")
        .get(id);
      const beforeJob = sql
        .prepare("SELECT * FROM jobs WHERE order_id=?")
        .get(id);
      const before = sql
        .prepare("SELECT * FROM work_queue WHERE order_id=?")
        .get(id)!;
      release();
      const stale = await loser;
      assert.equal(stale.status, 409);
      assert.equal(stale.body.code, "REFUND_STATE_CONFLICT");
      assert.deepEqual(
        sql.prepare("SELECT * FROM work_queue WHERE order_id=?").get(id),
        before,
      );
      assert.deepEqual(
        sql.prepare("SELECT * FROM orders WHERE id=?").get(id),
        beforeOrder,
      );
      assert.deepEqual(
        sql.prepare("SELECT * FROM jobs WHERE order_id=?").get(id),
        beforeJob,
      );
      await assertWorkLease(store, {
        orderId: id,
        version: order.materialVersion,
        token: "new-worker",
      });
    } finally {
      release();
      await loser;
    }
  });

test("material revisions and partial paid uploads stay held through maintenance until explicit valid completion", async () => {
  const { env, store, id, sql } = await paidFixture();
  await drainWorkQueue(store);
  const originalFetch = globalThis.fetch;
  let modelCalls = 0;
  globalThis.fetch = async () => {
    modelCalls++;
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              needsInput: "Please confirm your project role",
            }),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 20 },
    });
  };
  const { recoverWork, enqueueWork } = await import("../lib/work-queue");
  try {
    const revision = await call(env, `/orders/${id}/revise`, "POST", {});
    assert.equal(revision.status, 200);
    const revisionVersion = revision.body.order.materialVersion;
    await recoverWork(store);
    await enqueueWork(store, id);
    await drainWorkQueue(store);
    assert.equal(
      sql
        .prepare("SELECT COUNT(*) n FROM jobs WHERE order_id=? AND version=?")
        .get(id, revisionVersion)!.n,
      0,
    );
    assert.equal(modelCalls, 0);
    assert.equal((await store.order(id)).awaitingMaterials, true);
    const uploaded = await call(env, `/orders/${id}/materials`, "POST", {
      kind: "ps",
      name: "ps.txt",
      text: "I led a university statistics project, cleaned the dataset, and compared regression results for a team report.",
    });
    assert.equal(uploaded.status, 200);
    assert.equal(uploaded.body.order.materials.length, 1);
    const version = uploaded.body.order.materialVersion;
    await recoverWork(store);
    await drainWorkQueue(store);
    assert.equal(
      sql
        .prepare("SELECT COUNT(*) n FROM jobs WHERE order_id=? AND version=?")
        .get(id, version)!.n,
      0,
    );
    const incomplete = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(incomplete.status, 409);
    assert.equal(incomplete.body.code, "CORE_MATERIALS_REQUIRED");
    assert.equal((await store.order(id)).awaitingMaterials, true);
    await call(env, `/orders/${id}/materials`, "POST", {
      kind: "cv",
      name: "cv.txt",
      text: "Education: BSc Statistics. Experience: university research assistant, analysed customer data and documented the regression study.",
    });
    const current = await store.order(id);
    await store.run(
      "UPDATE materials SET data=json_set(data,'$.expiredAt','2020-01-01') WHERE order_id=? AND json_extract(data,'$.kind')='cv'",
      id,
    );
    const expired = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(expired.status, 409);
    assert.equal(expired.body.code, "MATERIAL_EXPIRED");
    assert.equal((await store.order(id)).awaitingMaterials, true);
    await store.run(
      "UPDATE materials SET data=json_remove(data,'$.expiredAt') WHERE order_id=?",
      id,
    );
    env.DEEPSEEK_API_KEY = "fake-model-boundary";
    const submitted = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.order.awaitingMaterials, false);
    assert.equal(
      sql
        .prepare(
          "SELECT status FROM work_queue WHERE order_id=? AND input_version=?",
        )
        .get(id, current.materialVersion)!.status,
      "pending",
    );
    await drainWorkQueue(store);
    assert.equal(modelCalls, 0);
    assert.equal(
      (await store.order(id)).job?.errorCode,
      "MATERIAL_REVIEW_REQUIRED",
    );
    await confirmParsedMaterials(env, id);
    await drainWorkQueue(store);
    assert.equal(modelCalls, 1);
    assert.equal((await store.order(id)).job!.status, "needs_input");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("refund rejection preserves an open material draft and only owner completion releases it", async () => {
  const { env, store, id, sql } = await paidFixture();
  await drainWorkQueue(store);
  await call(env, `/orders/${id}/revise`, "POST", {});
  const version = (await store.order(id)).materialVersion;
  await call(env, `/orders/${id}/refund`, "POST", {
    reason: "Review while editing materials",
  });
  const refund = (await store.order(id)).refunds![0];
  const rejected = await call(
    env,
    `/admin/refunds/${refund.id}`,
    "POST",
    { action: "reject", note: "Continue editing, do not submit yet" },
    admin,
  );
  assert.equal(rejected.status, 200);
  const { recoverWork } = await import("../lib/work-queue");
  await recoverWork(store);
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).awaitingMaterials, true);
  assert.equal(
    sql
      .prepare("SELECT COUNT(*) n FROM jobs WHERE order_id=? AND version=?")
      .get(id, version)!.n,
    0,
  );
  assert.equal(
    (await call(env, `/orders/${id}/process`, "POST", {})).status,
    200,
  );
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).status, "delivered");
  assert.equal((await store.order(id)).reports!.length, 2);
});

for (const change of ["version", "refund", "expiry"] as const)
  test(`material completion cannot release or enqueue a stale draft after concurrent ${change}`, async () => {
    const { env, store, id, sql } = await paidFixture();
    await drainWorkQueue(store);
    await call(env, `/orders/${id}/revise`, "POST", {});
    const version = (await store.order(id)).materialVersion;
    const originalBatch = env.DB.batch;
    let intercepted = false;
    env.DB.batch = async (statements: { query: string }[]) => {
      if (
        !intercepted &&
        statements[0]?.query.startsWith("UPDATE orders SET status=CASE")
      ) {
        intercepted = true;
        if (change === "version")
          await store.run(
            "UPDATE orders SET material_version=material_version+1 WHERE id=?",
            id,
          );
        if (change === "refund")
          await store.run(
            "UPDATE orders SET status='refunding' WHERE id=?",
            id,
          );
        if (change === "expiry")
          await store.run(
            "UPDATE materials SET data=json_set(data,'$.expiredAt','2020-01-01') WHERE order_id=?",
            id,
          );
      }
      return originalBatch(statements);
    };
    const result = await call(env, `/orders/${id}/process`, "POST", {});
    assert.equal(intercepted, true);
    assert.equal(result.status, 409);
    assert.equal(result.body.code, "ORDER_CHANGED");
    assert.equal((await store.order(id)).awaitingMaterials, true);
    assert.equal(
      sql
        .prepare(
          "SELECT COUNT(*) n FROM work_queue WHERE order_id=? AND input_version>=?",
        )
        .get(id, version)!.n,
      0,
    );
  });

test("a preexisting pending outbox and direct processor cannot bypass a held material version", async () => {
  const { env, store, id, sql } = await paidFixture();
  await drainWorkQueue(store);
  await call(env, `/orders/${id}/revise`, "POST", {});
  const version = (await store.order(id)).materialVersion;
  await store.run(
    "INSERT INTO work_queue(order_id,input_version,updated_at) VALUES(?,?,?)",
    id,
    version,
    new Date().toISOString(),
  );
  const result = await drainWorkQueue(store);
  assert.equal(result.claimed, 0);
  const { processOrder } = await import("../lib/process");
  await assert.rejects(processOrder(store, id), {
    code: "MATERIALS_AWAITING_SUBMISSION",
  });
  assert.equal(
    sql
      .prepare("SELECT COUNT(*) n FROM jobs WHERE order_id=? AND version=?")
      .get(id, version)!.n,
    0,
  );
});

test("deleting paid material before the first worker starts holds the new version", async () => {
  const { env, store, id, sql } = await paidFixture();
  const before = await store.order(id);
  const removed = await call(
    env,
    `/orders/${id}/materials/${before.materials[0].id}`,
    "DELETE",
  );
  assert.equal(removed.status, 200);
  assert.equal(removed.body.order.awaitingMaterials, true);
  const { recoverWork } = await import("../lib/work-queue");
  await recoverWork(store);
  await drainWorkQueue(store);
  assert.equal(
    sql.prepare("SELECT COUNT(*) n FROM jobs WHERE order_id=?").get(id)!.n,
    0,
  );
  assert.equal((await store.order(id)).awaitingMaterials, true);
  assert.equal(
    (await call(env, `/orders/${id}/process`, "POST", {})).body.code,
    "CORE_MATERIALS_REQUIRED",
  );
});

test("explicit material submission durably restores a held cancelled outbox before request continuation", async () => {
  const { env, store, id, sql } = await paidFixture();
  await drainWorkQueue(store);
  await call(env, `/orders/${id}/revise`, "POST", {});
  const held = await store.order(id);
  await store.run(
    "INSERT INTO work_queue(order_id,input_version,updated_at) VALUES(?,?,?)",
    id,
    held.materialVersion,
    new Date().toISOString(),
  );
  const { recoverWork, submitMaterials } = await import("../lib/work-queue");
  await recoverWork(store);
  assert.equal(
    sql
      .prepare(
        "SELECT status FROM work_queue WHERE order_id=? AND input_version=?",
      )
      .get(id, held.materialVersion)!.status,
    "cancelled",
  );
  await submitMaterials(store, held);
  assert.equal(
    sql
      .prepare(
        "SELECT status FROM work_queue WHERE order_id=? AND input_version=?",
      )
      .get(id, held.materialVersion)!.status,
    "pending",
  );
  await recoverWork(store);
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).status, "delivered");
});

for (const scenario of [
  {
    status: "cancelled",
    attempts: 1,
    errorCode: "PROCESS_FAILED",
    code: "JOB_CANCELLED",
  },
  {
    status: "failed",
    attempts: 1,
    errorCode: "TOKEN_BUDGET",
    code: "TOKEN_BUDGET",
  },
  {
    status: "failed",
    attempts: 1,
    errorCode: "ORDER_TOKEN_BUDGET",
    code: "ORDER_TOKEN_BUDGET",
  },
] as const)
  test(`stale multi-tab completion preserves nonresumable ${scenario.errorCode}/${scenario.attempts} job`, async () => {
    const { env, store, id, sql } = await paidFixture();
    const job = await ensureJob(store, id);
    await store.jobSave({ ...job, ...scenario });
    await store.run("UPDATE orders SET status='failed' WHERE id=?", id);
    await store.run(
      "UPDATE work_queue SET status='blocked' WHERE order_id=?",
      id,
    );
    const results = await Promise.all([
      call(env, `/orders/${id}/process`, "POST", {}),
      call(env, `/orders/${id}/process`, "POST", {}),
    ]);
    assert.ok(
      results.every((r) => r.status === 409 && r.body.code === scenario.code),
    );
    const { recoverWork } = await import("../lib/work-queue");
    await recoverWork(store);
    await drainWorkQueue(store);
    const current = await store.order(id);
    assert.equal(current.status, "failed");
    assert.equal(current.job!.attempts, scenario.attempts);
    assert.equal(current.report, undefined);
    assert.equal(
      sql.prepare("SELECT status FROM work_queue WHERE order_id=?").get(id)!
        .status,
      "blocked",
    );
  });

test("completion resumes failed work even when another tab increases its diagnostic attempts", async () => {
  const { env, store, id, sql } = await paidFixture();
  const job = await ensureJob(store, id);
  await store.jobSave({
    ...job,
    status: "failed",
    attempts: 2,
    errorCode: "PROCESS_FAILED",
  });
  await store.run("UPDATE orders SET status='failed' WHERE id=?", id);
  await store.run(
    "UPDATE work_queue SET status='blocked' WHERE order_id=?",
    id,
  );
  const originalBatch = env.DB.batch;
  let intercepted = false;
  env.DB.batch = async (statements: { query: string }[]) => {
    if (
      !intercepted &&
      statements[0]?.query.startsWith("UPDATE orders SET status=CASE")
    ) {
      intercepted = true;
      await store.jobSave({
        ...job,
        status: "failed",
        attempts: 3,
        errorCode: "PROCESS_FAILED",
      });
    }
    return originalBatch(statements);
  };
  const result = await call(env, `/orders/${id}/process`, "POST", {});
  assert.equal(intercepted, true);
  assert.equal(result.status, 200);
  await drainWorkQueue(store);
  const current = await store.order(id);
  assert.equal(current.status, "delivered");
  assert.equal(current.job!.attempts, 4);
  assert.equal(
    sql.prepare("SELECT status FROM work_queue WHERE order_id=?").get(id)!
      .status,
    "done",
  );
});

test("a genuinely new paid material version may submit after the previous version exhausted attempts", async () => {
  const { env, store, id } = await paidFixture();
  const job = await ensureJob(store, id);
  const previousVersion = (await store.order(id)).materialVersion;
  await store.run(
    "INSERT INTO usage_calls(id,job_id,order_id,version,kind,reserved_tokens,status,created_at) VALUES(?,?,?,?,?,30000,'reserved',?)",
    "prior-version-usage",
    job.id,
    id,
    previousVersion,
    "generate",
    new Date().toISOString(),
  );
  await store.jobSave({
    ...job,
    status: "failed",
    attempts: 3,
    errorCode: "PROCESS_FAILED",
  });
  await store.run("UPDATE orders SET status='failed' WHERE id=?", id);
  await store.run(
    "UPDATE work_queue SET status='blocked' WHERE order_id=?",
    id,
  );
  const upload = await call(env, `/orders/${id}/materials`, "POST", {
    kind: "ps",
    name: "ps.txt",
    text: "I led a statistics project and compared regression outputs for a collaborative research report.",
  });
  assert.equal(upload.status, 200);
  await call(env, `/orders/${id}/materials`, "POST", {
    kind: "cv",
    name: "cv.txt",
    text: "Education: BSc Statistics. Research assistant working on university data analysis and regression documentation.",
  });
  const submitted = await call(env, `/orders/${id}/process`, "POST", {});
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.order.awaitingMaterials, false);
  assert.ok(submitted.body.order.materialVersion > previousVersion);
  assert.equal(
    (await store.first<{ n: number }>(
      "SELECT SUM(COALESCE(actual_tokens,reserved_tokens)) n FROM usage_calls WHERE order_id=?",
      id,
    ))!.n,
    30000,
  );
});

test("test payment and report publication stamp the same atomic order update used by history", async () => {
  const { env, sql } = setup();
  env.BACKGROUND_PROCESSING = "true";
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const store = new Store(env);
  const old = "2000-01-01T00:00:00.000Z";
  await store.run(
    "UPDATE orders SET data=json_set(data,'$.updatedAt',?) WHERE id=?",
    old,
    id,
  );
  const paid = await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: id,
  });
  assert.ok(Date.parse(paid.body.order.updatedAt) > Date.parse(old));
  await store.run(
    "UPDATE orders SET data=json_set(data,'$.updatedAt',?) WHERE id=?",
    old,
    id,
  );
  await drainWorkQueue(store);
  assert.equal((await store.order(id)).status, "delivered");
  const history = (await call(env, "/orders")).body.orders[0];
  assert.ok(Date.parse(history.updatedAt) > Date.parse(old));
  assert.equal(
    sql.prepare("SELECT COUNT(*) n FROM reports WHERE order_id=?").get(id)!.n,
    1,
  );
});
