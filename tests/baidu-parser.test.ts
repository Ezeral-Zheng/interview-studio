/* eslint-disable @typescript-eslint/no-explicit-any -- Simulated untrusted provider boundaries. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseWithBaidu,
  textFromBaiduResult,
  parseResultKey,
  type BaiduParseState,
} from "../lib/baidu-parser";
import { setup, call, other } from "./harness";
import { handleApi } from "../lib/api";

const pageText =
  "Research internship: independently cleaned 120 business records and compared project results.";
function fakeProvider({
  pending = false,
  unsafe = false,
  uncertain = false,
  quota = false,
} = {}) {
  const counts = { auth: 0, submit: 0, query: 0, result: 0 };
  const fetcher = (async (input: any, init: RequestInit = {}) => {
    const url = new URL(String(input));
    assert.equal(init.redirect, "manual");
    if (url.pathname === "/oauth/2.0/token") {
      counts.auth++;
      const body = new URLSearchParams(String(init.body));
      assert.equal(body.get("client_secret"), "fake-secret");
      return Response.json({
        access_token: "fake-access-token",
        expires_in: 3600,
      });
    }
    if (url.pathname.endsWith("/task")) {
      counts.submit++;
      if (uncertain) throw new Error("Do not echo secret URL: " + url);
      if (quota)
        return Response.json({
          error_code: 17,
          error_msg: "fake-secret provider detail",
        });
      const body = new URLSearchParams(String(init.body));
      assert.ok(body.get("file_data"));
      assert.equal(body.has("file_url"), false);
      return Response.json({ result: { task_id: "task-" + counts.submit } });
    }
    if (url.pathname.endsWith("/query")) {
      counts.query++;
      const taskId = new URLSearchParams(String(init.body)).get("task_id");
      return Response.json({
        result: {
          task_id: taskId,
          status: pending ? "processing" : "success",
          parse_result_url: unsafe
            ? "http://127.0.0.1/private"
            : "https://test.bj.bcebos.com/result.json?signature=private",
        },
      });
    }
    if (url.hostname === "test.bj.bcebos.com") {
      counts.result++;
      return Response.json({
        pages: [
          {
            page_num: 0,
            text: pageText,
            layouts: [{ type: "text", position: [1, 2, 3, 4], text: pageText }],
          },
        ],
      });
    }
    throw new Error("Unexpected destination");
  }) as typeof fetch;
  return { counts, fetcher };
}
function context() {
  const { env, objects } = setup();
  env.BAIDU_OCR_API_KEY = crypto.randomUUID();
  env.BAIDU_OCR_SECRET_KEY = "fake-secret";
  let state: BaiduParseState | undefined;
  return {
    env,
    objects,
    args: () => ({
      env,
      bytes: new TextEncoder().encode("fake document"),
      name: "CV.pdf",
      sourceKey: "private/original",
      state,
      saveState: async (next: BaiduParseState) => {
        state = next;
      },
      fence: async () => {},
    }),
    ready: () => {
      if (state) state.nextPollAt = 0;
    },
    state: () => state,
  };
}
test("partial Baidu pages are cached as a reviewable preview without losing readable text", async () => {
  const fixture = context(),
    provider = fakeProvider();
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    if (new URL(String(input)).hostname === "test.bj.bcebos.com")
      return Response.json({
        pages: [{ text: pageText }, { text: "", layouts: [] }],
      });
    return provider.fetcher(input, init);
  }) as typeof fetch;
  try {
    await assert.rejects(() => parseWithBaidu(fixture.args()), {
      code: "DOCUMENT_PARSE_WAITING",
    });
    fixture.ready();
    const preview = await parseWithBaidu(fixture.args());
    assert.equal(preview.text, pageText);
    assert.deepEqual((preview as any).emptyPages, [2]);
    assert.equal((preview as any).pageCount, 2);
    assert.equal(fixture.state()?.status, "complete");
    const cached = await parseWithBaidu(fixture.args());
    assert.deepEqual((cached as any).emptyPages, [2]);
    assert.equal(provider.counts.submit, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("Baidu async submission persists task, polls without resubmission, and caches page structure privately", async () => {
  const fixture = context(),
    provider = fakeProvider();
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) => e.code === "DOCUMENT_PARSE_WAITING",
    );
    assert.equal(fixture.state()?.taskId, "task-1");
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) => e.code === "DOCUMENT_PARSE_WAITING",
    );
    assert.equal(provider.counts.query, 0);
    fixture.ready();
    const result = await parseWithBaidu(fixture.args());
    assert.equal(result.text, pageText);
    assert.equal(provider.counts.submit, 1);
    assert.equal(provider.counts.auth, 1);
    assert.ok(fixture.objects.has(parseResultKey("private/original")));
    await parseWithBaidu(fixture.args());
    assert.equal(provider.counts.result, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("an ambiguous submission failure never automatically resubmits or leaks access tokens", async () => {
  const fixture = context(),
    provider = fakeProvider({ uncertain: true });
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) =>
        e.code === "BAIDU_NETWORK" && !e.message.includes("fake-access-token"),
    );
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) => e.code === "BAIDU_SUBMISSION_UNKNOWN",
    );
    assert.equal(provider.counts.submit, 1);
  } finally {
    globalThis.fetch = original;
  }
});
test("Baidu quota errors are actionable and do not expose raw provider messages", async () => {
  const fixture = context(),
    provider = fakeProvider({ quota: true });
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) =>
        e.code === "BAIDU_SERVICE_REJECTED" &&
        !e.message.includes("fake-secret"),
    );
    assert.equal(fixture.state()?.status, "rejected");
  } finally {
    globalThis.fetch = original;
  }
});
test("provider result URLs cannot reach localhost and redirects are disabled", async () => {
  const fixture = context(),
    provider = fakeProvider({ unsafe: true });
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await assert.rejects(() => parseWithBaidu(fixture.args()));
    fixture.ready();
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) => e.code === "BAIDU_RESULT_INVALID",
    );
    assert.equal(provider.counts.result, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("table blocks retain their reading position and missing page text blocks acceptance", () => {
  assert.equal(
    textFromBaiduResult({
      pages: [
        {
          layouts: [
            { type: "text", text: "Research" },
            { type: "table", layout_id: "t1" },
            { type: "text", text: "Reflection" },
          ],
          tables: [{ layout_id: "t1", markdown: "| A | B |" }],
        },
      ],
    }),
    "Research\n| A | B |\nReflection",
  );
  assert.throws(
    () => textFromBaiduResult({ pages: [{ text: pageText }, { text: "" }] }),
    (e: any) => e.code === "BAIDU_INCOMPLETE_RESULT",
  );
});
async function pdfOrder() {
  const fixture = setup();
  fixture.env.BAIDU_OCR_API_KEY = crypto.randomUUID();
  fixture.env.BAIDU_OCR_SECRET_KEY = "fake-secret";
  const id = (
    await call(fixture.env, "/orders", "POST", { programmeId: "afa" })
  ).body.order.id;
  await call(fixture.env, `/orders/${id}/materials`, "POST", {
    kind: "cv",
    name: "cv.txt",
    text: "Completed finance coursework and a company internship with accounting data analysis responsibilities.",
  });
  const form = new FormData();
  form.set("kind", "ps");
  form.set(
    "file",
    new File(["fake scanned PDF"], "ps.pdf", { type: "application/pdf" }),
  );
  const result = await handleApi(
    new Request(`https://test.local/api/orders/${id}/materials`, {
      method: "POST",
      body: form,
    }),
    fixture.env,
    { userId: "u1", email: "student@test.local", displayName: "Student" },
  );
  assert.equal(result.status, 200);
  return { ...fixture, id };
}
function makeDue(sql: any, id: string) {
  sql
    .prepare(
      "UPDATE jobs SET data=json_set(data,'$.nextRunAt',0) WHERE order_id=?",
    )
    .run(id);
  sql
    .prepare(
      "UPDATE materials SET data=json_set(data,'$.documentParse.nextPollAt',0) WHERE order_id=? AND json_extract(data,'$.documentParse.taskId') IS NOT NULL",
    )
    .run(id);
}
test("paid order reads resume parsing after 24 hours without new submissions or consuming attempts", async () => {
  const fixture = await pdfOrder(),
    provider = fakeProvider({ pending: true });
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await call(fixture.env, `/orders/${fixture.id}`, "GET");
    assert.equal(provider.counts.submit, 0);
    const paid = await call(fixture.env, `/orders/${fixture.id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "baidu-pay",
    });
    assert.equal(paid.body.order.status, "processing");
    assert.equal(paid.body.order.job.attempts, 0);
    assert.equal(
      JSON.stringify(paid.body.order.materials).includes("task-1"),
      false,
    );
    assert.equal(
      (
        await call(
          fixture.env,
          `/orders/${fixture.id}`,
          "GET",
          undefined,
          other,
        )
      ).status,
      404,
    );
    fixture.sql
      .prepare(
        "UPDATE materials SET data=json_set(data,'$.documentParse.submittedAt',?) WHERE order_id=? AND json_extract(data,'$.documentParse.taskId') IS NOT NULL",
      )
      .run(Date.now() - 2 * 86400000, fixture.id);
    for (let i = 0; i < 4; i++) {
      makeDue(fixture.sql, fixture.id);
      const next = await call(fixture.env, `/orders/${fixture.id}`, "GET");
      assert.equal(next.body.order.status, "processing");
      assert.equal(next.body.order.job.attempts, 0);
    }
    assert.equal(provider.counts.submit, 1);
    globalThis.fetch = fakeProvider().fetcher;
    makeDue(fixture.sql, fixture.id);
    await call(fixture.env, `/orders/${fixture.id}`, "GET");
    const parsed = fixture.sql
      .prepare(
        "SELECT parsed_text FROM materials WHERE order_id=? AND json_extract(data,'$.kind')='ps'",
      )
      .get(fixture.id) as any;
    assert.equal(parsed.parsed_text, pageText);
    assert.equal(fixture.objects.size, 3);
    await call(fixture.env, `/orders/${fixture.id}`, "DELETE");
    assert.equal(fixture.objects.size, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("refunding an order prevents pending Baidu task polling", async () => {
  const fixture = await pdfOrder(),
    provider = fakeProvider();
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await call(fixture.env, `/orders/${fixture.id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "baidu-refund",
    });
    await call(fixture.env, `/orders/${fixture.id}/refund`, "POST", {
      reason: "cancel test",
    });
    makeDue(fixture.sql, fixture.id);
    await call(fixture.env, `/orders/${fixture.id}`, "GET");
    assert.equal(provider.counts.query, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("a killed parser worker resumes after its lease expires without submitting a duplicate task", async () => {
  const fixture = await pdfOrder(),
    provider = fakeProvider();
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await call(fixture.env, `/orders/${fixture.id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "baidu-expired-lease",
    });
    makeDue(fixture.sql, fixture.id);
    fixture.sql
      .prepare(
        "UPDATE jobs SET status='running',data=json_set(data,'$.status','running','$.leaseExpiresAt',0) WHERE order_id=?",
      )
      .run(fixture.id);
    await call(fixture.env, `/orders/${fixture.id}`, "GET");
    assert.equal(provider.counts.submit, 1);
    assert.equal(provider.counts.query, 1);
    const row = fixture.sql
      .prepare(
        "SELECT parsed_text FROM materials WHERE order_id=? AND json_extract(data,'$.kind')='ps'",
      )
      .get(fixture.id) as any;
    assert.equal(row.parsed_text, pageText);
  } finally {
    globalThis.fetch = original;
  }
});

test("cancellation during the provider response cannot leave a parsed private result behind", async () => {
  const fixture = context(),
    provider = fakeProvider();
  const original = globalThis.fetch;
  globalThis.fetch = provider.fetcher;
  try {
    await assert.rejects(() => parseWithBaidu(fixture.args()));
    fixture.ready();
    await assert.rejects(() =>
      parseWithBaidu({
        ...fixture.args(),
        saveState: async (state) => {
          if (state.status === "complete") throw new Error("Order cancelled");
        },
      }),
    );
    assert.equal(fixture.objects.size, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("long-document running status remains pending and reuses the existing provider task", async () => {
  const fixture = context(),
    provider = fakeProvider({ pending: true });
  const original = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    const response = await provider.fetcher(input, init);
    if (String(input).includes("/task/query")) {
      const data = (await response.json()) as any;
      data.result.status = "running";
      return Response.json(data);
    }
    return response;
  }) as typeof fetch;
  try {
    await assert.rejects(() => parseWithBaidu(fixture.args()));
    fixture.ready();
    await assert.rejects(
      () => parseWithBaidu(fixture.args()),
      (e: any) => e.code === "DOCUMENT_PARSE_WAITING",
    );
    assert.equal(provider.counts.submit, 1);
    assert.equal(provider.counts.query, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("layout boundaries restore glued resume text without dropping a name classified as a header", () => {
  assert.equal(
    textFromBaiduResult({
      pages: [
        {
          text: "XinyuJiangEDUCATIONOverall GPA: 84/100",
          markdown: "## EDUCATION\n\nOverall GPA: 84/100",
          layouts: [
            { type: "header", text: "XinyuJiang" },
            { type: "paragraph_title", text: "EDUCATION" },
            { type: "text", text: "Overall GPA: 84/100" },
          ],
        },
      ],
    }),
    "XinyuJiang\nEDUCATION\nOverall GPA: 84/100",
  );
});
test("an incomplete layout list cannot discard content present in full page text", () => {
  assert.equal(
    textFromBaiduResult({
      pages: [
        {
          text: "Name\nFull education and research evidence.",
          layouts: [{ type: "header", text: "Name" }],
        },
      ],
    }),
    "Name\nFull education and research evidence.",
  );
});
