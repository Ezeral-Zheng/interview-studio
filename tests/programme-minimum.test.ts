import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin, user, other } from "./harness";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";
import { programmeCatalogue } from "../lib/programme-catalogue";
import {
  interviewQuestionCount,
  applyInterviewQuestionMinimum,
} from "../lib/programme-availability";
import { refundUnavailableProgrammeOrders } from "../lib/knowledge-refund";
import { processOrder } from "../lib/process";
import { curateKnowledge } from "../lib/knowledge-curation";
import { runMaintenance } from "../lib/maintenance";

const entry = programmeCatalogue.find(
  (p) => p.name === "Master of Science in Computer Science - General Stream",
)!;
const noteId = (i: number) => i.toString(16).padStart(24, "0");
const question = (i: number) => `请解释第${i + 1}个测试算法的适用条件？`;
const flow = "本场只有英文个人面试，没有笔试。";
async function fixture() {
  const f = setup();
  f.env.REPORT_FORMAT_VERSION = "4";
  f.env.TIKHUB_API_KEY = "fake-only";
  f.env.DEEPSEEK_API_KEY = "fake-only";
  const store = new Store(f.env);
  const created = await call(f.env, "/orders", "POST", {
    schoolId: entry.schoolId,
    catalogueId: entry.id,
    productType: "summary",
  });
  assert.equal(created.status, 200);
  const programme = await store.programme(created.body.order.programmeId);
  return { ...f, store, programme, order: created.body.order };
}
function provider(
  count: number,
  options: { empty?: boolean; fail?: boolean } = {},
) {
  const calls = { searches: 0, details: 0, curation: 0 };
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === "api.tikhub.io") {
      if (options.fail) return new Response("unavailable", { status: 502 });
      if (url.pathname.endsWith("search_notes")) {
        calls.searches++;
        return Response.json({
          code: 200,
          data: {
            has_more: false,
            items: options.empty
              ? []
              : Array.from({ length: 3 }, (_, i) => ({
                  id: noteId(i + 1),
                  title: "香港大学 CS 面经",
                })),
          },
        });
      }
      calls.details++;
      return Response.json({
        code: 200,
        data: {
          note_list: [
            {
              id: url.searchParams.get("note_id"),
              title: "香港大学 CS 面经",
              desc: [
                entry.name,
                flow,
                ...Array.from({ length: count }, (_, i) => question(i)),
              ].join("\n"),
            },
          ],
        },
      });
    }
    calls.curation++;
    const payload = JSON.parse(String(init?.body));
    const content = JSON.parse(payload.messages[1].content);
    const ids = content.sources.map((s: { id: string }) => s.id);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              sourceIds: ids,
              questions: Array.from({ length: count }, (_, i) => ({
                zh: question(i),
                en: `Explain test algorithm ${i + 1}.`,
                title: `测试算法${i + 1}`,
                theme: "算法原理",
                evidence: [
                  { sourceId: ids[i % ids.length], quote: question(i) },
                ],
              })),
              interviewFlow: {
                overview: flow,
                steps: [
                  {
                    title: "个人面试",
                    description: flow,
                    evidence: [{ sourceId: ids[0], quote: flow }],
                  },
                ],
                variations: [],
              },
            }),
          },
        },
      ],
      usage: { total_tokens: 100 },
    });
  };
  return { calls, fetcher };
}

for (const count of [0, 20, 21]) {
  test(`a completed collection of ${count} interview questions ${count <= 20 ? "delists" : "keeps"} the programme`, async () => {
    const { store, programme } = await fixture();
    const mock = provider(count, { empty: count === 0 });
    const result = await collectProgramme(
      store,
      programme,
      admin.userId,
      mock.fetcher,
    );
    assert.equal(result.status, count <= 20 ? "unavailable" : "ready");
    if (count <= 20) {
      assert.equal(result.unavailability?.interviewQuestionCount, count);
      assert.equal(result.unavailability?.minimumRequired, 21);
    } else assert.equal(result.unavailability, undefined);
    assert.equal(mock.calls.searches, 2);
  });
}

test("low question count refunds every paid undelivered order and blocks future purchases", async () => {
  const { env, store, programme, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  const second = (
    await call(
      env,
      "/orders",
      "POST",
      { programmeId: programme.id, productType: "summary" },
      other,
    )
  ).body.order;
  for (const [o, identity] of [
    [order, user],
    [second, other],
  ] as const) {
    assert.equal(
      (
        await call(
          env,
          `/orders/${o.id}/pay`,
          "POST",
          { provider: "test", idempotencyKey: o.id },
          identity,
        )
      ).status,
      200,
    );
  }
  const draft = (
    await call(env, "/orders", "POST", {
      programmeId: programme.id,
      productType: "summary",
    })
  ).body.order;
  const mock = provider(20);
  await collectProgramme(store, programme, admin.userId, mock.fetcher);
  for (const o of [order, second]) {
    const current = await store.order(o.id);
    assert.equal(current.status, "refunded");
    assert.equal(current.paymentStatus, "test_refunded");
    assert.equal(current.refunds?.length, 1);
    assert.equal(current.refunds?.[0].amount, 19.9);
    assert.match(current.refunds![0].reason, /资料不足/);
    assert.doesNotMatch(current.refunds![0].reason, /20道|21道/);
    assert.equal(current.report, undefined);
  }
  for (const selection of [
    { programmeId: programme.id },
    { schoolId: entry.schoolId, catalogueId: entry.id },
    { schoolId: entry.schoolId, programmeName: entry.name },
  ]) {
    const result = await call(env, "/orders", "POST", {
      ...selection,
      productType: "summary",
    });
    assert.equal(result.status, 409);
    assert.equal(result.body.code, "PROGRAMME_UNAVAILABLE");
    assert.match(result.body.error, /已.*检索.*不支持购买/);
  }
  const payment = await call(env, `/orders/${draft.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: draft.id,
  });
  assert.equal(payment.status, 409);
  assert.equal(payment.body.code, "PROGRAMME_UNAVAILABLE");
  assert.equal(
    (
      await call(
        env,
        `/admin/programmes/${programme.id}`,
        "PATCH",
        { status: "ready" },
        admin,
      )
    ).status,
    409,
  );
  assert.equal((await store.order(order.id)).refunds?.length, 1);
});

test("collection API failures remain operational errors and do not claim insufficient questions", async () => {
  const { store, programme } = await fixture();
  await assert.rejects(
    collectProgramme(
      store,
      programme,
      admin.userId,
      provider(0, { fail: true }).fetcher,
    ),
  );
  const current = await store.programme(programme.id);
  assert.notEqual(current.status, "unavailable");
  assert.equal(current.unavailability, undefined);
});

test("question counts deduplicate oral questions and exclude written, empty or unsupported records", async () => {
  const { programme } = await fixture();
  programme.sources = [
    {
      id: "s",
      title: "面经",
      url: "https://example.com/post",
      excerpt: "原文",
      type: "测试",
    },
  ];
  const q = {
    id: "q",
    zh: "解释算法？",
    en: "Explain an algorithm.",
    theme: "算法",
    sourceIds: ["s"],
    intent: "测试",
  };
  programme.questions = [
    q,
    { ...q, id: "duplicate", zh: "解释 算法?" },
    { ...q, id: "written", zh: "计算复杂度", mode: "written" },
    { ...q, id: "empty", zh: " " },
    {
      ...q,
      id: "unsupported",
      zh: "不存在的题目",
      sourceIds: ["s", "missing"],
    },
  ];
  assert.equal(interviewQuestionCount(programme), 1);
});

test("a missing detail response does not become a zero-question delisting", async () => {
  const { store, programme } = await fixture();
  const result = await collectProgramme(
    store,
    programme,
    admin.userId,
    async (input) => {
      const url = new URL(String(input));
      return Response.json({
        code: 200,
        data: url.pathname.endsWith("search_notes")
          ? { has_more: false, items: [{ id: noteId(1), title: "面经" }] }
          : {},
      });
    },
  );
  assert.equal(result.status, "needs_review");
  assert.equal(result.unavailability, undefined);
});

test("refunds for a delisted programme are idempotent and the restore button cannot bypass it", async () => {
  const { store, programme, env } = await fixture();
  const result = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(20).fetcher,
  );
  await refundUnavailableProgrammeOrders(store, result);
  await refundUnavailableProgrammeOrders(store, result);
  const restore = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(restore.status, 409);
  assert.equal(restore.body.code, "PROGRAMME_UNAVAILABLE");
  assert.equal((await store.programme(programme.id)).status, "unavailable");
});

test("21 verified interview questions let a paid summary complete normally", async () => {
  const { env, store, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: order.id,
  });
  const original = globalThis.fetch;
  globalThis.fetch = provider(21).fetcher;
  try {
    await processOrder(store, order.id);
    const result = await store.order(order.id);
    assert.equal(result.status, "delivered", result.job?.error);
    assert.equal(result.report?.summaryQuestions?.length, 21);
    assert.equal(result.refunds?.length, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("sources with zero usable oral questions still produce a definitive zero-question delisting", async () => {
  const { store, programme } = await fixture();
  const result = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(0).fetcher,
  );
  assert.equal(result.status, "unavailable");
  assert.equal(result.unavailability?.interviewQuestionCount, 0);
});

test("direct curation refuses unread images rather than claiming too few questions", async () => {
  const { store, programme } = await fixture();
  const complete = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(21).fetcher,
  );
  complete.sources![0].images = [{ index: 1, status: "failed" }];
  await assert.rejects(curateKnowledge(store, complete, provider(20).fetcher), {
    code: "KNOWLEDGE_READ_INCOMPLETE",
  });
});

test("a paid order with incomplete detail reads is held for review without a false insufficiency refund", async () => {
  const { env, store, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: order.id,
  });
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    return Response.json({
      code: 200,
      data: url.pathname.endsWith("search_notes")
        ? { has_more: false, items: [{ id: noteId(1), title: "面经" }] }
        : {},
    });
  };
  try {
    await processOrder(store, order.id);
    const result = await store.order(order.id);
    assert.equal(result.status, "needs_input");
    assert.equal(result.refunds?.length, 0);
    assert.equal(result.job?.errorCode, "KNOWLEDGE_NOT_READY");
  } finally {
    globalThis.fetch = original;
  }
});

test("a programme summary edit after delisting does not prevent required refunds", async () => {
  const { env, store, programme, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: order.id,
  });
  const unavailable = applyInterviewQuestionMinimum(programme);
  unavailable.version++;
  await store.programmePatch(unavailable, programme.version);
  const edited = {
    ...unavailable,
    summary: "新的内部备注",
    version: unavailable.version + 1,
  };
  await store.programmePatch(edited, unavailable.version);
  await refundUnavailableProgrammeOrders(store, unavailable);
  assert.equal((await store.order(order.id)).status, "refunded");
});

test("delisting immediately before publication prevents delivery and refunds the paid order", async () => {
  const { env, store, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: order.id,
  });
  const originalFetch = globalThis.fetch;
  const originalBatch = env.DB.batch;
  let injected = false;
  globalThis.fetch = provider(21).fetcher;
  env.DB.batch = async (statements: { query: string }[]) => {
    if (
      !injected &&
      statements[0]?.query.startsWith("INSERT OR IGNORE INTO reports")
    ) {
      injected = true;
      const p = await store.programme(order.programmeId);
      const unavailable = applyInterviewQuestionMinimum({
        ...p,
        questions: p.questions!.slice(0, 20),
      });
      unavailable.version++;
      await store.programmePatch(unavailable, p.version);
    }
    return originalBatch(statements);
  };
  try {
    await processOrder(store, order.id);
    assert.equal(injected, true);
    const result = await store.order(order.id);
    assert.equal(result.status, "refunded");
    assert.equal(result.report, undefined);
  } finally {
    globalThis.fetch = originalFetch;
    env.DB.batch = originalBatch;
  }
});

test("editing an available library down to 20 questions delists it", async () => {
  const { env, store, programme } = await fixture();
  const ready = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(21).fetcher,
  );
  const changed = await call(
    env,
    `/admin/programmes/${programme.id}`,
    "PATCH",
    { questions: ready.questions!.slice(0, 20), status: "ready" },
    admin,
  );
  assert.equal(changed.status, 200);
  assert.equal(changed.body.programme.status, "unavailable");
  assert.equal(
    changed.body.programme.unavailability.interviewQuestionCount,
    20,
  );
});

test("delisting completes an already requested refund without creating a second refund record", async () => {
  const { env, store, programme, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: order.id,
  });
  await call(env, `/orders/${order.id}/refund`, "POST", {
    reason: "学生已先提交退款申请",
  });
  assert.equal((await store.order(order.id)).status, "refunding");
  await collectProgramme(store, programme, admin.userId, provider(20).fetcher);
  const result = await store.order(order.id);
  assert.equal(result.status, "refunded");
  assert.equal(result.refunds?.length, 1);
  assert.equal(result.refunds?.[0].status, "test_refunded");
});

test("pausing while editing cannot bypass the minimum through a later restore", async () => {
  const { env, store, programme } = await fixture();
  const ready = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(21).fetcher,
  );
  await call(
    env,
    `/admin/programmes/${programme.id}`,
    "PATCH",
    { questions: ready.questions!.slice(0, 20), status: "paused" },
    admin,
  );
  const restored = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.notEqual(restored.body.programme?.status, "ready");
  assert.equal((await store.programme(programme.id)).status, "unavailable");
});

test("manual editing cannot treat unread images as a completed low-count result", async () => {
  const { env, store, programme } = await fixture();
  const ready = await collectProgramme(
    store,
    programme,
    admin.userId,
    provider(21).fetcher,
  );
  const sources = structuredClone(ready.sources!);
  sources[0].images = [{ index: 1, status: "failed" }];
  const changed = await call(
    env,
    `/admin/programmes/${programme.id}`,
    "PATCH",
    { sources, questions: ready.questions!.slice(0, 20), status: "ready" },
    admin,
  );
  assert.equal(changed.status, 422);
  assert.equal(changed.body.code, "KNOWLEDGE_READ_INCOMPLETE");
  assert.equal((await store.programme(programme.id)).status, "ready");
});

test("one refund processing failure cannot block other orders and maintenance retries the missed order", async () => {
  const { env, store, programme, order } = await fixture();
  env.BACKGROUND_PROCESSING = "true";
  const second = (
    await call(env, "/orders", "POST", {
      programmeId: programme.id,
      productType: "summary",
    })
  ).body.order;
  for (const id of [order.id, second.id])
    await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: id,
    });
  const unavailable = applyInterviewQuestionMinimum(programme);
  unavailable.version++;
  await store.programmePatch(unavailable, programme.version);
  const original = store.order.bind(store);
  let failed = false;
  store.order = async (id: string, owner?: string) => {
    if (id === order.id && !failed) {
      failed = true;
      throw new Error("Transient isolated failure");
    }
    return original(id, owner);
  };
  await refundUnavailableProgrammeOrders(store, unavailable);
  assert.equal((await original(second.id)).status, "refunded");
  assert.equal((await original(order.id)).status, "paid");
  await runMaintenance(new Store(env));
  assert.equal((await original(order.id)).status, "refunded");
});
