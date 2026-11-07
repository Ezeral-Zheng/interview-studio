import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness";
import { readPostImages } from "../lib/post-images";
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
