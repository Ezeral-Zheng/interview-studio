import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { setup, call } from "./harness";
import { readPostImages, resumePostImages } from "../lib/post-images";
import { taskHeartbeat } from "../lib/task-heartbeat";
import { ApiError } from "../lib/core";
import { baiduAccessToken } from "../lib/baidu-parser";
import { Store } from "../lib/store";
import { drainWorkQueue } from "../lib/work-queue";

test("OCR continues beyond nine polls and 7.5 minutes using the same paid task", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
  const { env } = setup();
  env.BAIDU_OCR_API_KEY = "duration-test";
  env.BAIDU_OCR_SECRET_KEY = "fake";
  const noteId = "1234567890abcdef12345678";
  await env.BUCKET.put(
    `post-ocr/${noteId}/1.state.json`,
    JSON.stringify({
      provider: "baidu-paddle-vl",
      status: "pending",
      taskId: "original-paid-task",
      submittedAt: Date.now(),
      nextPollAt: 0,
    }),
  );
  const originalFetch = globalThis.fetch;
  let queries = 0;
  globalThis.fetch = async (input, init) => {
    assert.equal(init?.signal?.aborted, false);
    const url = new URL(String(input));
    if (url.pathname === "/oauth/2.0/token")
      return Response.json({ access_token: "fake-token", expires_in: 3600 });
    if (url.pathname.endsWith("/query")) {
      assert.equal(
        new URLSearchParams(String(init?.body)).get("task_id"),
        "original-paid-task",
      );
      queries++;
      return Response.json({
        result: {
          task_id: "original-paid-task",
          status: queries < 70 ? "processing" : "success",
          ...(queries >= 70
            ? { parse_result_url: "https://duration.bj.bcebos.com/result" }
            : {}),
        },
      });
    }
    if (url.hostname === "duration.bj.bcebos.com")
      return Response.json({ pages: [{ text: "完整识别文字", layouts: [] }] });
    throw new Error("No image download or second paid submission allowed");
  };
  let settled = false;
  const start = Date.now();
  try {
    const task = resumePostImages({
      env,
      noteId,
      expectedCount: 1,
      fence: async () => {},
    });
    void task.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await setImmediate();
    for (let i = 0; i < 80 && !settled; i++) {
      t.mock.timers.tick(7000);
      await setImmediate();
    }
    assert.equal(settled, true);
    const result = await task;
    assert.equal(queries, 70);
    assert.ok(Date.now() - start > 450000);
    assert.equal(result[0].text, "完整识别文字");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("a failed image can resume after more than three diagnostic attempts", async () => {
  const { env } = setup();
  const noteId = "1234567890abcdef12345678";
  await env.BUCKET.put(
    `post-ocr/${noteId}/1.image.json`,
    JSON.stringify({
      index: 1,
      status: "failed",
      attempts: 9,
      nextRunAt: 0,
      errorCode: "IMAGE_DOWNLOAD_NETWORK",
    }),
  );
  let reads = 0;
  const result = await readPostImages({
    env,
    noteId,
    retryIncomplete: true,
    fence: async () => {},
    note: { images_list: [{ url: "https://sns-i11.rednotecdn.com/one" }] },
    fetcher: (async (_input, init) => {
      assert.equal(init?.signal?.aborted, false);
      return new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      });
    }) as typeof fetch,
    parse: async () => {
      reads++;
      return "恢复结果";
    },
  });
  assert.equal(reads, 1);
  assert.equal(result[0].status, "complete");
});

test("heartbeat renews during a long external wait, stops cleanly and retains lease loss", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  const heartbeat = taskHeartbeat(async () => {
    calls++;
  }, 20);
  for (let i = 0; i < 30; i++) {
    t.mock.timers.tick(20);
    await setImmediate();
  }
  assert.equal(calls, 30);
  await heartbeat.stop();
  t.mock.timers.tick(200);
  assert.equal(calls, 30);
  const failure = new Error("LEASE_LOST");
  const lost = taskHeartbeat(async () => {
    throw failure;
  }, 20);
  t.mock.timers.tick(20);
  await setImmediate();
  await assert.rejects(lost.check(), failure);
  await lost.stop();
});

test("cancelling during a stalled download aborts the request and releases ownership", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { env, sql, objects } = setup();
  const noteId = "1234567890abcdef12345678";
  let cancelled = false;
  let started!: () => void;
  const entered = new Promise<void>((r) => {
    started = r;
  });
  let signal: AbortSignal | undefined;
  const task = readPostImages({
    env,
    noteId,
    note: { images_list: [{ url: "https://sns-i11.rednotecdn.com/one" }] },
    fence: async () => {
      if (cancelled) throw new ApiError(409, "PROCESS_STOPPED", "已停止");
    },
    parse: async () => {
      throw new Error("Must not reach paid OCR");
    },
    fetcher: ((_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        signal = init?.signal ?? undefined;
        signal!.addEventListener("abort", () => reject(signal!.reason), {
          once: true,
        });
        started();
      })) as typeof fetch,
  });
  const rejected = assert.rejects(task, { code: "PROCESS_STOPPED" });
  await entered;
  cancelled = true;
  t.mock.timers.tick(20000);
  await rejected;
  assert.equal(signal?.aborted, true);
  assert.equal(
    sql.prepare("SELECT count(*) n FROM post_image_leases").get()!.n,
    0,
  );
  assert.equal(objects.has(`post-ocr/${noteId}/1.image.json`), false);
});

test("cancelling one order's authentication does not interrupt another order", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { env } = setup();
  env.BAIDU_OCR_API_KEY = crypto.randomUUID();
  env.BAIDU_OCR_SECRET_KEY = "fake";
  let cancelled = false;
  const first = taskHeartbeat(async () => {
    if (cancelled) throw new ApiError(409, "PROCESS_STOPPED", "已停止");
  }, 20);
  const second = taskHeartbeat(async () => {}, 20);
  const requests: { signal: AbortSignal; resolve: (res: Response) => void }[] =
    [];
  const base = ((_input, init) =>
    new Promise<Response>((resolve, reject) => {
      const signal = init!.signal!;
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
      requests.push({ signal, resolve });
    })) as typeof fetch;
  try {
    const a = baiduAccessToken(env, first.fetcher(base));
    const b = baiduAccessToken(env, second.fetcher(base));
    const failed = assert.rejects(a, { code: "PROCESS_STOPPED" });
    await setImmediate();
    assert.equal(requests.length, 2);
    cancelled = true;
    t.mock.timers.tick(20);
    await failed;
    assert.equal(requests[0].signal.aborted, true);
    assert.equal(requests[1].signal.aborted, false);
    requests[1].resolve(
      Response.json({ access_token: "second-token", expires_in: 3600 }),
    );
    assert.equal(await b, "second-token");
  } finally {
    await first.stop();
    await second.stop();
  }
});

test("a model request lasting over ten minutes renews both queue and job ownership", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.now() });
  const { env, sql } = setup();
  env.BACKGROUND_PROCESSING = "true";
  env.DEEPSEEK_API_KEY = "fake-duration-key";
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: id,
  });
  sql
    .prepare(
      "UPDATE orders SET data=json_set(data,'$.fictional',json('false')) WHERE id=?",
    )
    .run(id);
  sql
    .prepare(
      "UPDATE materials SET parsed_text=?,data=json_set(data,'$.review.status','confirmed') WHERE order_id=?",
    )
    .run(
      "Verified fixture material for a model ownership test, with sufficient coursework and project detail.",
      id,
    );
  const store = new Store(env);
  const originalFetch = globalThis.fetch;
  let entered!: () => void;
  const started = new Promise<void>((r) => {
    entered = r;
  });
  let calls = 0;
  let signal: AbortSignal | undefined;
  globalThis.fetch = ((_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      calls++;
      signal = init?.signal ?? undefined;
      signal!.addEventListener("abort", () => reject(signal!.reason), {
        once: true,
      });
      entered();
    })) as typeof fetch;
  const task = drainWorkQueue(store);
  try {
    await setImmediate();
    assert.equal(calls, 1, JSON.stringify((await store.order(id)).job));
    await started;
    for (let i = 0; i < 40; i++) {
      t.mock.timers.tick(20000);
      await setImmediate();
    }
    const job = (await store.order(id)).job! as import("../lib/types").Job & {
      leaseExpiresAt: number;
    };
    assert.equal(job.status, "running");
    assert.ok(job.leaseExpiresAt > Date.now());
    assert.ok(
      Number(
        sql
          .prepare("SELECT lease_until FROM work_queue WHERE order_id=?")
          .get(id)!.lease_until,
      ) > Date.now(),
    );
    assert.equal((await drainWorkQueue(store)).claimed, 0);
    assert.equal(calls, 1);
    assert.equal(signal?.aborted, false);
  } finally {
    sql.prepare("UPDATE orders SET status='cancelled' WHERE id=?").run(id);
    t.mock.timers.tick(20000);
    await task;
    globalThis.fetch = originalFetch;
  }
  assert.equal(signal?.aborted, true);
  assert.equal(calls, 1);
});
