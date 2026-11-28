import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness";
import { readPostImages, resumePostImages } from "../lib/post-images";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";
import type { Programme } from "../lib/types";

test("reads every image in order, caches OCR, and never treats a failed image as empty", async () => {
  const { env } = setup();
  let calls = 0;
  const parse = async (_bytes: Uint8Array, index: number) => {
    calls++;
    if (index === 2) throw new Error("unreadable");
    return index === 1 ? "笔试：\n1. 求路径数量" : "面试：自我介绍";
  };
  const note = {
    images_list: [
      { original: "https://sns-i11.rednotecdn.com/one" },
      { url: "https://sns-i11.rednotecdn.com/two" },
      { url: "https://sns-i11.rednotecdn.com/three" },
    ],
  };
  const fetcher = (async () =>
    new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "image/png" },
    })) as typeof fetch;
  const options = {
    env,
    noteId: "1234567890abcdef12345678",
    note,
    fetcher,
    parse,
    fence: async () => {},
  };
  const first = await readPostImages(options);
  assert.equal(first.length, 3);
  assert.equal(first[0].index, 1);
  assert.equal(first[0].status, "complete");
  assert.equal(first[1].status, "failed");
  assert.equal(first[2].status, "complete");
  assert.equal(calls, 3);
  const second = await readPostImages(options);
  assert.equal(calls, 3);
  assert.deepEqual(second, first);
});

test("unsafe or unsupported image URLs never reach the network", async () => {
  const { env } = setup();
  let calls = 0;
  const result = await readPostImages({
    env,
    noteId: "1234567890abcdef12345678",
    note: {
      images_list: [
        { url: "http://127.0.0.1/secret" },
        { url: "https://evil.test/image" },
      ],
    },
    fence: async () => {},
    fetcher: (async () => {
      calls++;
      return new Response();
    }) as typeof fetch,
    parse: async () => "text",
  });
  assert.equal(calls, 0);
  assert.ok(result.every((i) => i.status === "unavailable"));
});

test("all images are processed and cached without a batch deadline", async () => {
  const { env, objects } = setup();
  let downloads = 0,
    ocr = 0;
  const options = {
    env,
    noteId: "1234567890abcdef12345678",
    fence: async () => {},
    fetcher: (async () => {
      downloads++;
      return new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      });
    }) as typeof fetch,
    parse: async () => {
      ocr++;
      return "真实面试问题";
    },
  };
  const first = await readPostImages({
    ...options,
    note: { images_list: [{ url: "https://sns-i11.rednotecdn.com/original" }] },
  });
  assert.equal(first[0].status, "complete");
  assert.equal(downloads, 1);
  assert.ok(objects.has("post-ocr/1234567890abcdef12345678/manifest.json"));
  const resumed = await resumePostImages(options);
  assert.equal(resumed[0].text, "真实面试问题");
  await resumePostImages(options);
  assert.equal(downloads, 1);
  assert.equal(ocr, 1);
});

test("an explicit resume retries only failed images and preserves completed OCR", async () => {
  const { env } = setup();
  let fail = true;
  const indices: number[] = [];
  const options = {
    env,
    noteId: "1234567890abcdef12345678",
    fence: async () => {},
    fetcher: (async () =>
      new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      })) as typeof fetch,
    parse: async (_bytes: Uint8Array, index: number) => {
      indices.push(index);
      if (index === 2 && fail) throw Error("transient");
      return "已核对原图";
    },
  };
  await readPostImages({
    ...options,
    note: {
      images_list: [
        { url: "https://sns-i11.rednotecdn.com/1" },
        { url: "https://sns-i11.rednotecdn.com/2" },
      ],
    },
  });
  fail = false;
  const resumed = await resumePostImages({ ...options, forceRetry: true });
  assert.deepEqual(indices, [1, 2, 2]);
  assert.ok(resumed.every((image) => image.status === "complete"));
});

test("two independent callers cannot submit the same cached image twice", async () => {
  const { env } = setup();
  let started!: () => void,
    release!: () => void,
    calls = 0;
  const entered = new Promise<void>((r) => {
    started = r;
  });
  const blocked = new Promise<void>((r) => {
    release = r;
  });
  const options = {
    env,
    noteId: "1234567890abcdef12345678",
    note: {
      images_list: [{ url: "https://sns-i11.rednotecdn.com/same-image" }],
    },
    fence: async () => {},
    parse: async () => {
      calls++;
      started();
      await blocked;
      return "共享图片";
    },
    fetcher: (async () =>
      new Response(new Uint8Array([1]), {
        headers: { "content-type": "image/png" },
      })) as typeof fetch,
  };
  const first = readPostImages(options);
  await entered;
  const second = readPostImages(options);
  await new Promise<void>((r) => setTimeout(r, 20));
  release();
  const results = await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.ok(results.some((r) => r[0].status === "pending"));
});

test("legacy OCR checkpoints with a task ID resume without a URL manifest", async () => {
  const { env } = setup();
  env.BAIDU_OCR_API_KEY = "legacy-task-key";
  env.BAIDU_OCR_SECRET_KEY = "fake-secret";
  await env.BUCKET.put(
    "post-ocr/1234567890abcdef12345678/1.state.json",
    JSON.stringify({
      provider: "baidu-paddle-vl",
      status: "pending",
      taskId: "legacy-task",
      submittedAt: Date.now() - 10000,
      nextPollAt: 0,
    }),
  );
  const original = globalThis.fetch;
  let queries = 0;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/oauth/2.0/token")
      return Response.json({ access_token: "fake-token", expires_in: 3600 });
    if (url.pathname.endsWith("/query")) {
      queries++;
      return Response.json({
        result: {
          task_id: "legacy-task",
          status: "success",
          parse_result_url: "https://test.bj.bcebos.com/result",
        },
      });
    }
    if (url.hostname === "test.bj.bcebos.com")
      return Response.json({
        pages: [{ page_num: 0, text: "旧任务识别结果", layouts: [] }],
      });
    throw Error("No download or resubmission allowed");
  };
  try {
    const result = await resumePostImages({
      env,
      noteId: "1234567890abcdef12345678",
      expectedCount: 1,
      fence: async () => {},
    });
    assert.equal(result[0].text, "旧任务识别结果");
    assert.equal(queries, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("unread post images cannot be declared a ready library or insufficient evidence", async () => {
  const { env } = setup();
  env.TIKHUB_API_KEY = "fake";
  const store = new Store(env);
  await store.init();
  const p: Programme = {
    id: "image-only-cs",
    school: "香港大学",
    name: "Computer Science",
    shortName: "CS",
    aliases: [],
    status: "pending",
    version: 1,
    updatedAt: "2026-11-01",
    summary: "待采集",
    sourceCount: 0,
    questionCount: 0,
  };
  await store.programmeSave(p);
  const requested: string[] = [];
  const fetcher = (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("search_notes")) {
      requested.push(url.searchParams.get("keyword")!);
      return Response.json({
        code: 200,
        data: {
          items: [{ id: "1234567890abcdef12345678", title: "HKUCS面经" }],
        },
      });
    }
    return Response.json({
      code: 200,
      data: {
        note_list: [
          {
            id: "1234567890abcdef12345678",
            title: "HKUCS面经",
            desc: "",
            images_list: [{ url: "https://sns-i11.rednotecdn.com/one" }],
          },
        ],
      },
    });
  }) as typeof fetch;
  const result = await collectProgramme(store, p, "test", fetcher);
  assert.deepEqual(requested, ["HKUCS面经", "HKUCS面试"]);
  assert.equal(result.status, "needs_review");
  assert.equal(result.sources?.[0].images?.[0].status, "unavailable");
  assert.equal(result.writtenExam?.status, "unknown");
});
