/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin } from "./harness";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";
import { buildCollectionKeywords } from "../lib/collection-keyword";
import type { Programme } from "../lib/types";

test("collection always uses separate abbreviation-based 面经 and 面试 queries", () => {
  const programme = {
    school: "香港大学",
    name: "Computer Science",
    shortName: "CS",
    aliases: [],
  } as unknown as Programme;
  assert.deepEqual(buildCollectionKeywords(programme), [
    "HKUCS面经",
    "HKUCS面试",
  ]);
});

test("ECIC uses its verified subject acronym instead of the degree wrapper", () => {
  const p = {
    schoolId: "the-university-of-hong-kong",
    school: "香港大学",
    name: "Master of Science in Electronic Commerce and Internet Computing",
    shortName: "MSc(ECom&IComp)",
    aliases: ["MSc(ECom&IComp)", "MSc ECIC", "ECIC"],
  } as Programme;
  assert.deepEqual(buildCollectionKeywords(p), ["HKUECIC面经", "HKUECIC面试"]);
});

async function searchFixture() {
  const { env, sql } = setup();
  env.TIKHUB_API_KEY = "fake";
  const store = new Store(env);
  await store.init();
  const programme: Programme = {
    id: "search-top30",
    school: "测试学校",
    schoolAliases: ["TEST"],
    name: "测试专业",
    shortName: "TP",
    aliases: [],
    status: "pending",
    version: 1,
    updatedAt: "2026-11-06",
    summary: "待采集",
    sourceCount: 0,
    questionCount: 0,
  };
  await store.programmeSave(programme);
  return { store, programme, sql };
}
const noteId = (index: number) => index.toString(16).padStart(24, "0");
function detailResponse(url: URL) {
  return Response.json({
    code: 200,
    data: {
      note_list: [
        {
          id: url.searchParams.get("note_id"),
          title: "测试学校 测试专业 面经",
          desc: "测试学校 测试专业面试：自我介绍，Why申请动机，项目经历和Python工具。",
        },
      ],
    },
  });
}

test("preserves parsed post bodies before keyword and programme attribution filters discard them", async () => {
  const { store, programme } = await searchFixture();
  const notes = [
    {
      id: noteId(1),
      title: "测试学校 测试专业 课程记录",
      desc: "课程和校园记录，不包含考核经历。",
    },
    {
      id: noteId(2),
      title: "其他学校 其他专业 面经",
      desc: "面试问了项目经历。user@example.com token=private-value",
    },
    {
      id: noteId(3),
      title: "测试学校 测试专业 面经",
      desc: "测试学校 测试专业面试：自我介绍，Why申请动机，项目经历和Python工具。",
    },
  ];
  let requests = 0;
  const result = await collectProgramme(
    store,
    programme,
    "test",
    async (input) => {
      requests++;
      const url = new URL(String(input));
      if (url.pathname.endsWith("search_notes"))
        return Response.json({
          code: 200,
          data: { items: notes, has_more: false },
        });
      const note = notes.find((n) => n.id === url.searchParams.get("note_id"));
      assert.ok(note);
      return Response.json({ code: 200, data: { note_list: [note] } });
    },
  );
  assert.deepEqual(
    result.sources?.map((s) => s.id),
    ["xhs-" + noteId(3)],
  );
  for (const note of notes) {
    const saved = await store.env.BUCKET!.get(`post-ocr/${note.id}/note.json`);
    assert.ok(saved, "even a filtered-out post must keep its body checkpoint");
    const text = new TextDecoder().decode(await saved.arrayBuffer());
    const body = JSON.parse(text);
    assert.equal(body.id, note.id);
    assert.equal(body.title, note.title);
    assert.ok(body.content.length > 0);
    if (note.id !== noteId(2)) assert.equal(body.content, note.desc);
    assert.ok(!text.includes("user@example.com"));
    assert.ok(!text.includes("private-value"));
  }
  assert.equal(
    requests,
    5,
    "two searches and three unique details, without replay",
  );
});

test("reads the first 30 results per query across pages, retaining separate cursors and deduplicating details", async () => {
  const { store, programme, sql } = await searchFixture();
  const searches: { keyword: string; page: number }[] = [];
  const details: string[] = [];
  const result = await collectProgramme(
    store,
    programme,
    "test",
    async (input) => {
      const url = new URL(String(input));
      if (!url.pathname.endsWith("search_notes")) {
        details.push(url.searchParams.get("note_id")!);
        return detailResponse(url);
      }
      const keyword = url.searchParams.get("keyword")!;
      const page = Number(url.searchParams.get("page"));
      searches.push({ keyword, page });
      assert.equal(url.searchParams.get("sort_type"), "general");
      if (page === 2) {
        assert.equal(url.searchParams.get("search_id"), keyword + "-id");
        assert.equal(
          url.searchParams.get("search_session_id"),
          keyword + "-session",
        );
      } else assert.equal(url.searchParams.has("search_id"), false);
      const offset = keyword.endsWith("面经") ? 0 : 20;
      return Response.json({
        code: 200,
        data: {
          search_id: keyword + "-id",
          search_session_id: keyword + "-session",
          next_page: page + 1,
          data: {
            has_more: true,
            items: Array.from({ length: 20 }, (_, i) => ({
              note: {
                id: noteId(offset + (page - 1) * 20 + i + 1),
                title: "测试学校 测试专业 面经",
              },
            })),
          },
        },
      });
    },
  );
  assert.deepEqual(searches, [
    { keyword: "TESTTP面经", page: 1 },
    { keyword: "TESTTP面经", page: 2 },
    { keyword: "TESTTP面试", page: 1 },
    { keyword: "TESTTP面试", page: 2 },
  ]);
  assert.equal(details.length, 50);
  assert.equal(new Set(details).size, 50);
  assert.deepEqual(
    details,
    Array.from({ length: 50 }, (_, i) => noteId(i + 1)),
  );
  assert.equal(result.sourceCount, 50);
  const record = JSON.parse(
    String(
      sql
        .prepare("SELECT data FROM collections WHERE programme_id=?")
        .get(programme.id)!.data,
    ),
  );
  assert.equal(record.requests, 54);
  assert.equal(record.candidateCount, 50);
  assert.equal(record.detailCount, 50);
  assert.deepEqual(
    record.searches.map((s: any) => [s.results.length, s.stopReason]),
    [
      [30, "limit"],
      [30, "limit"],
    ],
  );
  assert.equal(record.searches[0].results[29].noteId, noteId(30));
  assert.equal(record.searches[1].results[29].noteId, noteId(50));
});

test("two disjoint query results read all 60 unique details and never read rank 31", async () => {
  const { store, programme } = await searchFixture();
  const details: string[] = [];
  let searches = 0;
  await collectProgramme(store, programme, "test", async (input) => {
    const url = new URL(String(input));
    if (!url.pathname.endsWith("search_notes")) {
      details.push(url.searchParams.get("note_id")!);
      return detailResponse(url);
    }
    searches++;
    const offset = url.searchParams.get("keyword")!.endsWith("面经") ? 0 : 100;
    return Response.json({
      code: 200,
      data: {
        items: Array.from({ length: 35 }, (_, i) => ({
          id: noteId(offset + i + 1),
          title: "测试学校 测试专业 面经",
        })),
      },
    });
  });
  assert.equal(searches, 2);
  assert.equal(details.length, 60);
  assert.ok(!details.includes(noteId(31)) && !details.includes(noteId(131)));
});

test("an exhausted search keeps the actual count and an empty first keyword still runs the second", async () => {
  const { store, programme, sql } = await searchFixture();
  const searched: string[] = [];
  let details = 0;
  await collectProgramme(store, programme, "test", async (input) => {
    const url = new URL(String(input));
    if (!url.pathname.endsWith("search_notes")) {
      details++;
      return detailResponse(url);
    }
    const keyword = url.searchParams.get("keyword")!;
    searched.push(keyword);
    return Response.json({
      code: 200,
      data: {
        has_more: false,
        items: keyword.endsWith("面经")
          ? []
          : [{ id: noteId(1), title: "测试学校 测试专业 面试" }],
      },
    });
  });
  assert.deepEqual(searched, ["TESTTP面经", "TESTTP面试"]);
  assert.equal(details, 1);
  const record = JSON.parse(
    String(
      sql
        .prepare("SELECT data FROM collections WHERE programme_id=?")
        .get(programme.id)!.data,
    ),
  );
  assert.deepEqual(
    record.searches.map((s: any) => s.results.length),
    [0, 1],
  );
});

test("repeated pagination is bounded and cannot produce a ready library", async () => {
  const { store, programme } = await searchFixture();
  let searches = 0;
  const result = await collectProgramme(
    store,
    programme,
    "test",
    async (input) => {
      const url = new URL(String(input));
      if (!url.pathname.endsWith("search_notes")) return detailResponse(url);
      searches++;
      return Response.json({
        code: 200,
        data: {
          search_id: "id",
          search_session_id: "session",
          has_more: true,
          items: Array.from({ length: 3 }, (_, i) => ({
            id: noteId(i + 1),
            title: "测试学校 测试专业 面经",
          })),
        },
      });
    },
  );
  assert.equal(searches, 4);
  assert.equal(result.sourceCount, 3);
  assert.equal(result.status, "needs_review");
});
test("existing research library never calls TikHub again", async () => {
  const { env } = setup(),
    store = new Store({ ...env, TIKHUB_API_KEY: "fake" });
  await store.init();
  let calls = 0;
  const p = await store.programme("afa");
  await assert.rejects(
    () =>
      collectProgramme(store, p, "admin", (async () => {
        calls++;
        return Response.json({});
      }) as typeof fetch),
    /已有/,
  );
  assert.equal(calls, 0);
});
test("unattributed sources delist the programme after one completed collection", async () => {
  const { env } = setup();
  env.TIKHUB_API_KEY = "fake-test";
  const store = new Store(env);
  await store.init();
  const p = (
    await call(
      env,
      "/admin/programmes",
      "POST",
      { school: "测试学校", name: "测试专业", shortName: "测试", aliases: [] },
      admin,
    )
  ).body.programme;
  p.schoolAliases = ["TEST"];
  p.shortName = "TP";
  await store.programmeSave(p);
  let calls = 0;
  const ids = Array.from(
    { length: 8 },
    (_, i) => "1234567890abcdef1234567" + i,
  );
  const fetcher = (async (url: any) => {
    calls++;
    const u = new URL(url);
    if (u.pathname.endsWith("search_notes"))
      return Response.json({
        code: 200,
        data: {
          items: ids.map((id) => ({ note: { id, title: "测试专业面经" } })),
        },
      });
    return Response.json({
      code: 200,
      data: {
        note_list: [
          {
            id: u.searchParams.get("note_id"),
            title: "面经",
            desc: "面试问了自我介绍、项目经历和Python。邮箱私密 user@example.com，token=should-never-store",
          },
        ],
      },
    });
  }) as typeof fetch;
  const result = await collectProgramme(store, p, "admin", fetcher);
  assert.equal(calls, 10);
  assert.equal(result.sourceCount, 0);
  assert.equal(result.status, "unavailable");
  assert.ok(!JSON.stringify(result).includes("user@example.com"));
  assert.ok(!JSON.stringify(result).includes("should-never-store"));
  await assert.rejects(
    () => collectProgramme(store, result, "admin", fetcher),
    /已有|已启动|不支持购买/,
  );
  assert.equal(calls, 10);
});
test("auto knowledge checks require explicit target attribution and at least three supported themes", async () => {
  const { assessCollectedKnowledge } = await import("../lib/collection");
  const p = {
    id: "new",
    school: "测试学校",
    name: "目标专业",
    shortName: "目标专业",
    aliases: [],
  } as any;
  const sources = Array.from({ length: 3 }, (_, i) => ({
    id: "s" + i,
    title: "测试学校 目标专业 面经",
    url: "https://example.com/" + i,
    excerpt: "自我介绍、Why、项目经历",
    type: "公开自述",
  }));
  const questions = Array.from({ length: 3 }, (_, i) => ({
    id: "q" + i,
    zh: "标准化题意",
    en: "Normalised question",
    theme: "theme" + i,
    sourceIds: ["s" + i],
    intent: "归纳题",
  }));
  assert.equal(assessCollectedKnowledge(p, sources, questions).ready, true);
  assert.equal(
    assessCollectedKnowledge(p, sources.slice(0, 2), questions).ready,
    false,
  );
  assert.equal(
    assessCollectedKnowledge(p, sources, questions.slice(0, 2)).ready,
    false,
  );
  assert.equal(
    assessCollectedKnowledge(
      p,
      sources.map((s) => ({ ...s, title: "其他学校 其他专业 面经" })),
      questions,
    ).ready,
    false,
  );
});
test("programme edits are rejected atomically while first collection is running", async () => {
  const { env, sql } = setup();
  env.TIKHUB_API_KEY = "fake";
  const store = new Store(env);
  await store.init();
  const p = (
    await call(
      env,
      "/admin/programmes",
      "POST",
      {
        school: "测试学校",
        name: "测试专业",
        shortName: "测试专业",
        aliases: [],
      },
      admin,
    )
  ).body.programme;
  p.schoolAliases = ["TEST"];
  p.shortName = "TP";
  await store.programmeSave(p);
  let entered: () => void = () => {},
    release: () => void = () => {};
  const started = new Promise<void>((r) => {
      entered = r;
    }),
    blocked = new Promise<void>((r) => {
      release = r;
    });
  const fetcher = (async (url: any) => {
    const u = new URL(url);
    if (u.pathname.endsWith("search_notes")) {
      entered();
      await blocked;
      return Response.json({
        code: 200,
        data: {
          items: Array.from({ length: 3 }, (_, i) => ({
            note: {
              id: "1234567890abcdef1234567" + i,
              title: "测试学校 测试专业 面经",
            },
          })),
        },
      });
    }
    return Response.json({
      code: 200,
      data: {
        note_list: [
          {
            id: u.searchParams.get("note_id"),
            title: "测试学校 测试专业 面经",
            desc: "测试学校 测试专业面试：自我介绍，Why申请动机，项目经历，Python工具",
          },
        ],
      },
    });
  }) as typeof fetch;
  const collection = collectProgramme(store, p, "admin", fetcher);
  await started;
  const edit = await call(
    env,
    `/admin/programmes/${p.id}`,
    "PATCH",
    { status: "paused", summary: "运营者暂停并修改概述" },
    admin,
  );
  release();
  const completed = await collection;
  assert.equal(edit.status, 409);
  assert.equal(completed.status, "unavailable");
  const latest = await store.programme(p.id),
    snapshot = sql
      .prepare(
        "SELECT data FROM knowledge_versions WHERE programme_id=? AND version=?",
      )
      .get(p.id, latest.version) as any;
  assert.deepEqual(JSON.parse(snapshot.data), latest);
});
test("collector rereads a pause that won the race immediately before its unique claim", async () => {
  const { env } = setup();
  env.TIKHUB_API_KEY = "fake";
  const store = new Store(env);
  await store.init();
  const p = (
    await call(
      env,
      "/admin/programmes",
      "POST",
      {
        school: "测试学校",
        name: "测试专业",
        shortName: "测试专业",
        aliases: [],
      },
      admin,
    )
  ).body.programme;
  const run = store.run.bind(store);
  let paused = false,
    calls = 0;
  store.run = async (query: string, ...values: unknown[]) => {
    if (query.startsWith("INSERT OR IGNORE INTO collections") && !paused) {
      paused = true;
      assert.equal(
        (
          await call(
            env,
            `/admin/programmes/${p.id}`,
            "PATCH",
            { status: "paused", summary: "采集开始前暂停" },
            admin,
          )
        ).status,
        200,
      );
    }
    return run(query, ...values);
  };
  await assert.rejects(
    () =>
      collectProgramme(store, p, "admin", (async () => {
        calls++;
        return Response.json({ code: 200, data: {} });
      }) as typeof fetch),
    /暂停/,
  );
  assert.equal(calls, 0);
  assert.equal((await store.programme(p.id)).status, "paused");
});
