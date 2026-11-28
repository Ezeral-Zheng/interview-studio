import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin } from "./harness";
import { Store } from "../lib/store";
import { resumeProgrammeImages } from "../lib/knowledge-images";
import { savePostImageManifest } from "../lib/post-images";
import { processOrder } from "../lib/process";
import { applyInterviewQuestionMinimum } from "../lib/programme-availability";
import { ApiError } from "../lib/core";
import { assertDeliveryKnowledge } from "../lib/document-format";

const noteId = "1234567890abcdef12345678";
async function fixture() {
  const f = setup();
  f.env.REPORT_FORMAT_VERSION = "4";
  f.env.DEEPSEEK_API_KEY = "fake-only";
  const store = new Store(f.env);
  await store.init();
  const p = await store.programme("tle");
  p.status = "needs_review";
  p.sources = [
    {
      id: "xhs-" + noteId,
      title: "香港科技大学 TLE 面经",
      url: "https://www.xiaohongshu.com/explore/" + noteId,
      excerpt: "个人问答，无笔试。",
      content:
        "个人问答，无笔试。\n" +
        Array.from({ length: 21 }, (_, i) => `面试问题${i + 1}？`).join("\n"),
      type: "自述",
      images: [{ index: 1, status: "pending" }],
    },
  ];
  p.sourceCount = 1;
  p.writtenExam = {
    status: "absent",
    evidence: [
      { sourceId: p.sources[0].id, quote: "无笔试", finding: "absent" },
    ],
    questions: [],
  };
  await store.programmeSave(p);
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES(?,?,?)",
    p.id,
    "completed",
    JSON.stringify({ requests: 59, pendingImageNoteIds: [noteId] }),
  );
  await savePostImageManifest(
    f.env,
    noteId,
    ["https://sns-i11.rednotecdn.com/original"],
    async () => {},
  );
  return { ...f, store, p };
}

test("one programme recovery lease prevents two orders from repeating image reads", async () => {
  const { env, store, p } = await fixture();
  let started!: () => void, release!: () => void;
  const entered = new Promise<void>((r) => {
    started = r;
  });
  const blocked = new Promise<void>((r) => {
    release = r;
  });
  let reads = 0;
  const first = resumeProgrammeImages(store, p, {
    parse: async () => {
      reads++;
      started();
      await blocked;
      return "原图的完整文字";
    },
    fetcher: (async () =>
      new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      })) as typeof fetch,
  });
  await entered;
  try {
    await assert.rejects(resumeProgrammeImages(store, p), {
      code: "KNOWLEDGE_IMAGES_WAITING",
    });
  } finally {
    release();
  }
  const result = await first;
  assert.equal(result.pending, false);
  assert.equal(reads, 1);
  assert.equal(result.programme.sources![0].images![0].status, "complete");
  const record = JSON.parse(
    (await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      p.id,
    ))!.data,
  );
  assert.equal(record.requests, 59);
  assert.deepEqual(record.pendingImageNoteIds, []);
  assert.equal(record.imageLeaseToken, undefined);
  assert.ok(env.BUCKET);
});

for (const existingV4 of [false, true]) {
  test(`a paid summary resumes OCR and re-curates ${existingV4 ? "an existing V4" : "a legacy"} library without repeating collection or OCR submission`, async () => {
    const { env, store, p } = await fixture();
    if (existingV4) {
      p.formatVersion = 4;
      p.sources![0].content = p.sources![0].content!.replace(
        "面试问题21？",
        "",
      );
      await store.programmeSave(p);
    }
    env.BAIDU_OCR_API_KEY = "fake-image-key";
    env.BAIDU_OCR_SECRET_KEY = "fake-secret";
    await env.BUCKET.put(
      `post-ocr/${noteId}/1.state.json`,
      JSON.stringify({
        provider: "baidu-paddle-vl",
        status: "pending",
        taskId: "existing-task",
        submittedAt: Date.now() - 10000,
        nextPollAt: 0,
      }),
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
    const oldFetch = globalThis.fetch;
    const calls = { queries: 0, models: 0 };
    globalThis.fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/oauth/2.0/token")
        return Response.json({ access_token: "fake-token", expires_in: 3600 });
      if (url.pathname.endsWith("/query")) {
        calls.queries++;
        return Response.json({
          result: {
            task_id: "existing-task",
            status: "success",
            parse_result_url: "https://test.bj.bcebos.com/result",
          },
        });
      }
      if (url.hostname === "test.bj.bcebos.com")
        return Response.json({
          pages: [{ page_num: 0, text: "面试问题21？", layouts: [] }],
        });
      if (url.hostname === "api.deepseek.com") {
        calls.models++;
        return Response.json({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify({
                  sourceIds: [p.sources![0].id],
                  questions: Array.from({ length: 21 }, (_, i) => ({
                    zh: `面试问题${i + 1}？`,
                    en: `Interview question ${i + 1}?`,
                    title: `问题${i + 1}`,
                    theme: "个人问答",
                    evidence: [
                      {
                        sourceId: p.sources![0].id,
                        quote: `面试问题${i + 1}？`,
                      },
                    ],
                  })),
                  interviewFlow: {
                    overview: "个人问答。",
                    steps: [
                      {
                        title: "个人问答",
                        description: "围绕题目交流。",
                        evidence: [
                          { sourceId: p.sources![0].id, quote: "个人问答" },
                        ],
                      },
                    ],
                    variations: [],
                  },
                }),
              },
            },
          ],
        });
      }
      throw Error(
        "No image download, paid collection or new OCR submission expected: " +
          url.pathname,
      );
    };
    try {
      await processOrder(store, order.id);
    } finally {
      globalThis.fetch = oldFetch;
    }
    const saved = await store.order(order.id);
    assert.equal(saved.status, "delivered", saved.job?.error);
    assert.equal(saved.id, order.id);
    assert.equal(saved.report!.summaryQuestions!.length, 21);
    assert.deepEqual(calls, { queries: 1, models: 1 });
  });
}

test("pending image checkpoints cannot trigger insufficient-question delisting", async () => {
  const { p } = await fixture();
  assert.throws(() => applyInterviewQuestionMinimum({ ...p, questions: [] }), {
    code: "KNOWLEDGE_READ_INCOMPLETE",
  });
  assert.throws(
    () => assertDeliveryKnowledge({ ...p, formatVersion: 4, status: "ready" }),
    { code: "KNOWLEDGE_READ_INCOMPLETE" },
  );
});

test("partial recovery is saved even if another legacy post has lost its image addresses", async () => {
  const { env, store, p } = await fixture();
  const second = "2234567890abcdef12345678";
  p.sources!.push({
    ...p.sources![0],
    id: "xhs-" + second,
    url: "https://www.xiaohongshu.com/explore/" + second,
  });
  await store.programmeSave(p);
  let reads = 0;
  const options = {
    parse: async () => {
      reads++;
      return "补读结果";
    },
    fetcher: (async () =>
      new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      })) as typeof fetch,
  };
  await assert.rejects(resumeProgrammeImages(store, p, options), {
    code: "KNOWLEDGE_IMAGE_SOURCE_MISSING",
  });
  const partial = await store.programme(p.id);
  assert.equal(partial.sources![0].images![0].status, "complete");
  assert.equal(partial.sources![1].images![0].status, "pending");
  await savePostImageManifest(
    env,
    second,
    ["https://sns-i11.rednotecdn.com/recovered"],
    async () => {},
  );
  const finished = await resumeProgrammeImages(store, partial, options);
  assert.equal(finished.pending, false);
  assert.equal(reads, 2);
});

test("cancelling the originating order stops publication of image results", async () => {
  const { store, p } = await fixture();
  let stopped = false;
  await assert.rejects(
    resumeProgrammeImages(store, p, {
      fence: async () => {
        if (stopped) throw new ApiError(409, "PROCESS_STOPPED", "已停止");
      },
      parse: async () => {
        stopped = true;
        return "不能写入的结果";
      },
      fetcher: (async () =>
        new Response(new Uint8Array([1]), {
          headers: { "content-type": "image/png" },
        })) as typeof fetch,
    }),
    { code: "PROCESS_STOPPED" },
  );
  assert.equal((await store.programme(p.id)).version, p.version);
  const c = JSON.parse(
    (await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      p.id,
    ))!.data,
  );
  assert.equal(c.imageLeaseToken, undefined);
});

test("the recovery endpoint requires an administrator and rejects unsafe or mismatched image inputs before changing checkpoints", async () => {
  const { env, p, objects } = await fixture();
  const route = `/admin/programmes/${p.id}/resume-images`;
  const key = `post-ocr/${noteId}/manifest.json`;
  const before = objects.get(key)!.slice();
  assert.equal((await call(env, route, "POST", {})).status, 403);
  for (const images of [
    [null],
    [{ sourceId: p.sources![0].id, index: 1, url: "http://127.0.0.1/private" }],
    [
      {
        sourceId: p.sources![0].id,
        index: 2,
        url: "https://sns-i11.rednotecdn.com/incorrect-index",
      },
    ],
  ]) {
    const result = await call(env, route, "POST", { images }, admin);
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_IMAGE_MANIFEST");
  }
  assert.deepEqual(objects.get(key), before);
});
