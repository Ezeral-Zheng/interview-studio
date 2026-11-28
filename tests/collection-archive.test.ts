import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin, user } from "./harness";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";
import {
  CollectionArchive,
  readCollectionArchive,
} from "../lib/collection-archive";
import { curateKnowledge } from "../lib/knowledge-curation";
import type { Programme } from "../lib/types";

const id = (n: number) => n.toString(16).padStart(24, "0");
async function fixture() {
  const f = setup();
  f.env.TIKHUB_API_KEY = "private-provider-key";
  const store = new Store(f.env);
  const p: Programme = {
    id: "archive-fixture",
    school: "测试学校",
    schoolAliases: ["TEST"],
    name: "测试专业",
    shortName: "TP",
    aliases: [],
    status: "accepted",
    version: 1,
    updatedAt: "2026-11-07",
    summary: "",
    sourceCount: 0,
    questionCount: 0,
  };
  await store.programmeSave(p);
  return { ...f, store, p };
}
const notes = [
  { id: id(1), title: "测试学校测试专业生活", desc: "只有课程记录" },
  { id: id(2), title: "其他学校其他专业面经", desc: "面试询问项目经历" },
  {
    id: id(3),
    title: "测试学校测试专业面经",
    desc: "面试：自我介绍、why申请、项目经历和Python工具。",
  },
];
function provider(onCall?: (url: URL) => void): typeof fetch {
  return async (input) => {
    const url = new URL(String(input));
    onCall?.(url);
    const data = url.pathname.endsWith("search_notes")
      ? { items: notes, has_more: false }
      : {
          note_list: notes.filter(
            (n) => n.id === url.searchParams.get("note_id"),
          ),
        };
    return Response.json({
      code: 200,
      request_id: "upstream-" + url.searchParams.toString(),
      cache_url: "https://cache.tikhub.io/cache/example",
      data,
    });
  };
}

test("all search/detail responses and bodies survive both exclusion stages with individual reasons", async () => {
  const { store, p, objects } = await fixture();
  await collectProgramme(store, p, "admin", provider());
  const row = await store.first<{ data: string }>(
    "SELECT data FROM collections WHERE programme_id=?",
    p.id,
  );
  const runId = JSON.parse(row!.data).runId;
  assert.ok(runId);
  const archive = await readCollectionArchive(store, runId);
  assert.equal(archive.requests.length, 5);
  assert.equal(archive.posts.length, 3);
  assert.ok(archive.requests.every((r) => objects.has(r.rawKey)));
  assert.ok(archive.requests.every((r) => r.providerRequestId && r.cacheUrl));
  for (const n of notes)
    assert.equal(archive.posts.find((p) => p.id === n.id)!.content, n.desc);
  assert.equal(archive.posts[0].decision.code, "NO_INTERVIEW_CONTENT");
  assert.equal(archive.posts[1].decision.code, "SCHOOL_NOT_MATCHED");
  assert.equal(archive.posts[2].decision.status, "included");
  assert.ok(
    archive.posts.every((p) => p.decision.reason && p.history.length >= 2),
  );
});

test("malformed upstream JSON is archived before rejection and never retried", async () => {
  const { store, p, objects } = await fixture();
  let calls = 0;
  await assert.rejects(
    () =>
      collectProgramme(store, p, "admin", async () => {
        calls++;
        return new Response("not-json", { status: 200 });
      }),
    /原始响应已保存/,
  );
  assert.equal(calls, 1);
  const rows = await store.all<{ status: string; data: string }>(
    "SELECT status,data FROM collection_requests",
  );
  assert.equal(rows.length, 1);
  const request = JSON.parse(rows[0].data);
  assert.equal(
    new TextDecoder().decode(objects.get(request.rawKey)),
    "not-json",
  );
  assert.equal(request.errorCode, "COLLECTION_RESPONSE_INVALID");
});

test("a body saved before a later detail failure remains available even if it fails keyword filtering", async () => {
  const { store, p } = await fixture();
  const fetcher = provider();
  await assert.rejects(() =>
    collectProgramme(store, p, "admin", async (input, init) => {
      const url = new URL(String(input));
      if (url.searchParams.get("note_id") === id(2))
        return Response.json({ code: 500, message: "failed" }, { status: 502 });
      return fetcher(input, init);
    }),
  );
  const row = await store.first<{ data: string }>(
    "SELECT data FROM collection_posts WHERE note_id=?",
    id(1),
  );
  assert.equal(JSON.parse(row!.data).content, notes[0].desc);
  assert.equal((await store.all("SELECT * FROM collection_posts")).length, 3);
  const failed = JSON.parse(
    (await store.first<{ data: string }>(
      "SELECT data FROM collection_posts WHERE note_id=?",
      id(2),
    ))!.data,
  );
  assert.equal(failed.decision.status, "review");
  assert.equal(failed.decision.code, "COLLECTION_PROVIDER_FAILED");
  assert.ok(failed.requestId);
});

test("archive storage failure prevents the first paid request", async () => {
  const { store, p } = await fixture();
  let calls = 0;
  store.env.BUCKET!.put = async () => {
    throw Error("storage offline");
  };
  await assert.rejects(
    () =>
      collectProgramme(
        store,
        p,
        "admin",
        provider(() => {
          calls++;
        }),
      ),
    /未调用收费/,
  );
  assert.equal(calls, 0);
  assert.equal(
    (await store.first<{ status: string }>(
      "SELECT status FROM collections WHERE programme_id=?",
      p.id,
    ))!.status,
    "failed",
  );
});

test("a raw response write failure retains upstream recovery IDs and stops subsequent requests", async () => {
  const { store, p } = await fixture();
  let calls = 0;
  const put = store.env.BUCKET!.put.bind(store.env.BUCKET);
  store.env.BUCKET!.put = ((key: string, value: string) => {
    if (key.includes("/responses/")) throw Error("write failed");
    return put(key, value);
  }) as typeof put;
  await assert.rejects(
    () =>
      collectProgramme(
        store,
        p,
        "admin",
        provider(() => {
          calls++;
        }),
      ),
    /存档失败/,
  );
  assert.equal(calls, 1);
  const row = await store.first<{ data: string; status: string }>(
    "SELECT status,data FROM collection_requests",
  );
  assert.equal(row!.status, "failed");
  assert.ok(JSON.parse(row!.data).providerRequestId);
  assert.ok(JSON.parse(row!.data).cacheUrl);
});

test("explicit recollection preserves the old run and an idempotency key cannot repeat paid calls", async () => {
  const { store, p } = await fixture();
  let calls = 0;
  const fetcher = provider(() => {
    calls++;
  });
  const first = await collectProgramme(store, p, "admin", fetcher);
  const oldRun = JSON.parse(
    (await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      p.id,
    ))!.data,
  ).runId;
  const options = {
    recollect: {
      idempotencyKey: "explicit-recollection-0001",
      expectedVersion: first.version,
    },
    imageMode: "cached-only" as const,
  };
  const refreshed = await collectProgramme(
    store,
    first,
    "admin",
    fetcher,
    undefined,
    options,
  );
  assert.equal(calls, 10);
  await collectProgramme(
    store,
    refreshed,
    "admin",
    fetcher,
    undefined,
    options,
  );
  assert.equal(calls, 10);
  assert.equal((await readCollectionArchive(store, oldRun)).requests.length, 5);
  assert.equal(
    (await readCollectionArchive(store, options.recollect.idempotencyKey)).posts
      .length,
    3,
  );
  await assert.rejects(
    () =>
      collectProgramme(store, refreshed, "admin", fetcher, undefined, {
        recollect: {
          idempotencyKey: "stale-recollection-0002",
          expectedVersion: first.version,
        },
      }),
    /版本已变化/,
  );
  assert.equal(calls, 10);
});

test("only administrators can read raw archives and per-post reasons", async () => {
  const { store, p, env } = await fixture();
  await collectProgramme(store, p, "admin", provider());
  const runId = JSON.parse(
    (await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      p.id,
    ))!.data,
  ).runId;
  const archive = await readCollectionArchive(store, runId);
  const path = "/admin/collection-runs/" + runId;
  assert.equal((await call(env, path, "GET", undefined, user)).status, 403);
  assert.equal((await call(env, path, "GET", undefined, admin)).status, 200);
  assert.equal(
    (
      await call(
        env,
        path + "/responses/" + archive.requests[0].id,
        "GET",
        undefined,
        user,
      )
    ).status,
    403,
  );
  const list = await call(
    env,
    "/admin/programmes/" + p.id + "/collection-runs",
    "GET",
    undefined,
    admin,
  );
  assert.equal(list.status, 200);
  assert.equal(list.body.runs[0].id, runId);
});

test("two programmes cannot reserve the same recollection key concurrently", async () => {
  const { store, p } = await fixture();
  const p2 = { ...p, id: "other-programme" };
  await store.programmeSave(p2);
  let calls = 0;
  const fetcher = provider(() => {
    calls++;
  });
  const a = await collectProgramme(store, p, "admin", fetcher);
  const b = await collectProgramme(store, p2, "admin", fetcher);
  const key = "same-recollection-key-0001";
  const results = await Promise.allSettled(
    [a, b].map((p) =>
      collectProgramme(store, p, "admin", fetcher, undefined, {
        recollect: { idempotencyKey: key, expectedVersion: p.version },
      }),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(calls, 15);
  const archive = await readCollectionArchive(store, key);
  assert.equal(archive.run.status, "completed");
  assert.equal(archive.requests.length, 5);
});

test("curation retains its originating archive when a different run starts during the provider call", async () => {
  const { store, p, objects } = await fixture();
  store.env.DEEPSEEK_API_KEY = "fake-only";
  const old = new CollectionArchive(store, "originating-run-00001");
  const next = new CollectionArchive(store, "replacement-run-00002");
  await old.start(p.id, "admin", "read");
  await next.start(p.id, "admin", "read");
  for (const archive of [old, next]) await archive.register(id(1), "test");
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES(?,'completed',?)",
    p.id,
    JSON.stringify({ runId: old.runId }),
  );
  const input = {
    ...p,
    sources: [
      {
        id: "xhs-" + id(1),
        title: "test",
        url: "https://www.xiaohongshu.com/explore/" + id(1),
        excerpt: "无亲历题目",
        content: "无亲历题目",
        type: "public",
      },
    ],
  };
  await curateKnowledge(store, input, async () => {
    await store.run(
      "UPDATE collections SET data=? WHERE programme_id=?",
      JSON.stringify({ runId: next.runId }),
      p.id,
    );
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              sourceIds: [],
              sourceDecisions: [
                {
                  sourceId: input.sources[0].id,
                  status: "excluded",
                  reason: "无亲历题目",
                },
              ],
              questions: [],
              interviewFlow: { overview: "", steps: [], variations: [] },
            }),
          },
        },
      ],
    });
  });
  assert.equal(
    (await readCollectionArchive(store, old.runId)).posts[0].decision.code,
    "CURATION_EXCLUDED",
  );
  assert.equal(
    (await readCollectionArchive(store, next.runId)).posts[0].decision.code,
    "DETAIL_NOT_READ",
  );
  assert.ok(
    [...objects.keys()].some((k) =>
      k.startsWith(`collection-archive/${old.runId}/curation/`),
    ),
  );
  assert.ok(
    ![...objects.keys()].some((k) =>
      k.startsWith(`collection-archive/${next.runId}/curation/`),
    ),
  );
});

test("an unverified refresh keeps the published unavailable library and archives a separate candidate", async () => {
  const { store, p } = await fixture();
  const first = await collectProgramme(store, p, "admin", provider());
  const published = {
    ...first,
    version: first.version + 1,
    status: "unavailable",
    unavailability: {
      code: "INTERVIEW_QUESTION_COUNT_TOO_LOW" as const,
      interviewQuestionCount: 7,
      minimumRequired: 21,
      checkedAt: "2026-11-07T00:00:00Z",
    },
  };
  await store.programmePatch(published, first.version);
  const refreshed = await collectProgramme(
    store,
    published,
    "admin",
    provider(),
    undefined,
    {
      recollect: {
        idempotencyKey: "held-refresh-run-00001",
        expectedVersion: published.version,
      },
      imageMode: "cached-only",
    },
  );
  assert.equal(refreshed.status, "unavailable");
  assert.deepEqual(refreshed.sources, published.sources);
  assert.deepEqual(refreshed.unavailability, published.unavailability);
  const row = await store.first<{ data: string }>(
    "SELECT data FROM collections WHERE programme_id=?",
    p.id,
  );
  const state = JSON.parse(row!.data);
  assert.equal(state.publication, "held-for-review");
  const snapshot = await store.env.BUCKET!.get(state.candidateKnowledgeKey);
  assert.ok(snapshot);
  const candidate = JSON.parse(
    new TextDecoder().decode(await snapshot.arrayBuffer()),
  );
  assert.equal(candidate.status, "needs_review");
  assert.equal(
    (await readCollectionArchive(store, "held-refresh-run-00001")).posts.length,
    3,
  );
});

for (const format of [undefined, "4"]) {
  test(`refresh cannot replace verified knowledge via ${format ? "an empty attribution result" : "legacy heuristics"} without curation`, async () => {
    const { store, p } = await fixture();
    const first = await collectProgramme(store, p, "admin", provider());
    const questions = Array.from({ length: 21 }, (_, i) => ({
      id: "verified-" + i,
      zh: `已核验问题${i}？`,
      en: `Verified question ${i}?`,
      theme: "面试",
      intent: "",
      sourceIds: [first.sources![0].id],
      mode: "oral" as const,
    }));
    const published = {
      ...first,
      status: "ready",
      version: first.version + 1,
      questions,
      questionCount: questions.length,
    };
    await store.programmePatch(published, first.version);
    store.env.REPORT_FORMAT_VERSION = format;
    const fetcher: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("search_notes"))
        return Response.json({
          code: 200,
          data: { items: notes, has_more: false },
        });
      return Response.json({
        code: 200,
        data: {
          note_list: [
            {
              id: url.searchParams.get("note_id"),
              title: format ? "其他学校其他专业面经" : "测试学校测试专业面经",
              desc: "面试：自我介绍、why申请、项目经历、Python工具。",
            },
          ],
        },
      });
    };
    const result = await collectProgramme(
      store,
      published,
      "admin",
      fetcher,
      undefined,
      {
        recollect: {
          idempotencyKey: "no-unverified-publish-" + (format ?? "legacy"),
          expectedVersion: published.version,
        },
      },
    );
    assert.equal(result.status, "ready");
    assert.equal(result.questions!.length, 21);
    const state = JSON.parse(
      (await store.first<{ data: string }>(
        "SELECT data FROM collections WHERE programme_id=?",
        p.id,
      ))!.data,
    );
    assert.equal(state.publication, "held-for-review");
  });
}

test("admin curation uses the held fresh candidate rather than recollecting or reprocessing the old published sources", async () => {
  const { store, p, env } = await fixture();
  const first = await collectProgramme(store, p, "admin", provider());
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("search_notes"))
      return Response.json({
        code: 200,
        data: { items: notes, has_more: false },
      });
    return Response.json({
      code: 200,
      data: {
        note_list: [
          {
            id: url.searchParams.get("note_id"),
            title: "测试学校测试专业新面经",
            desc: "最新面试：自我介绍、why申请、项目经历和Python工具。",
          },
        ],
      },
    });
  };
  await collectProgramme(store, first, "admin", fetcher, undefined, {
    recollect: {
      idempotencyKey: "admin-held-candidate-0001",
      expectedVersion: first.version,
    },
  });
  env.DEEPSEEK_API_KEY = "fake-only";
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.deepseek.com/chat/completions");
    const data = JSON.parse(JSON.parse(String(init?.body)).messages[1].content);
    assert.equal(data.sources.length, 3);
    assert.ok(
      data.sources.every((s: { text: string }) => s.text.includes("最新面试")),
    );
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              sourceIds: [],
              sourceDecisions: data.sources.map((s: { id: string }) => ({
                sourceId: s.id,
                status: "excluded",
                reason: "模拟完整核验后无合格题目",
              })),
              questions: [],
              interviewFlow: { overview: "", steps: [], variations: [] },
            }),
          },
        },
      ],
    });
  };
  try {
    const r = await call(
      env,
      "/admin/programmes/" + p.id + "/curate",
      "POST",
      {},
      admin,
    );
    assert.equal(r.status, 200);
    const state = JSON.parse(
      (await store.first<{ data: string }>(
        "SELECT data FROM collections WHERE programme_id=?",
        p.id,
      ))!.data,
    );
    assert.equal(state.publication, "published");
    assert.equal(state.candidateKnowledgeKey, undefined);
  } finally {
    globalThis.fetch = original;
  }
});
