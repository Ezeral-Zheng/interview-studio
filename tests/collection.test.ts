/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin } from "./harness";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";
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
test("unattributed sources remain insufficient after one bounded collection", async () => {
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
  assert.equal(calls, 6);
  assert.equal(result.sourceCount, 0);
  assert.equal(result.status, "insufficient");
  assert.ok(!JSON.stringify(result).includes("user@example.com"));
  assert.ok(!JSON.stringify(result).includes("should-never-store"));
  await assert.rejects(
    () => collectProgramme(store, result, "admin", fetcher),
    /已有|已启动/,
  );
  assert.equal(calls, 6);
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
  assert.equal(completed.status, "ready");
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
