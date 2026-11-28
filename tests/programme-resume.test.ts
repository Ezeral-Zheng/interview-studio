import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, admin, user } from "./harness";
import { Store } from "../lib/store";
import { collectProgramme } from "../lib/collection";

async function pausedProgramme(kind: "empty" | "partial" | "ready" = "empty") {
  const fixture = setup();
  const store = new Store(fixture.env);
  await store.init();
  const programme = await store.programme("afa");
  programme.status = "paused";
  if (kind !== "ready") {
    programme.sources =
      kind === "partial" ? programme.sources?.slice(0, 1) : [];
    programme.questions = [];
    programme.sourceCount = programme.sources?.length ?? 0;
    programme.questionCount = 0;
  }
  await store.programmeSave(programme);
  return { ...fixture, store, programme };
}

test("resuming an empty previously collected programme preserves its collection and cannot trigger another paid collection", async () => {
  const { env, sql, store, programme } = await pausedProgramme();
  env.TIKHUB_API_KEY = "fake-only";
  const collection = JSON.stringify({ requests: 6, sourceCount: 0 });
  await store.run(
    "INSERT INTO collections(programme_id,status,data) VALUES(?,?,?)",
    programme.id,
    "completed",
    collection,
  );
  const result = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.programme.status, "insufficient");
  assert.equal(result.body.programme.version, programme.version + 1);
  assert.equal(
    sql
      .prepare("SELECT data FROM collections WHERE programme_id=?")
      .get(programme.id)?.data,
    collection,
  );
  let requests = 0;
  await assert.rejects(
    collectProgramme(store, result.body.programme, admin.userId, async () => {
      requests++;
      throw new Error("must not contact paid collection provider");
    }),
    { code: "COLLECTION_ALREADY_STARTED" },
  );
  assert.equal(requests, 0);
  assert.equal(
    (await call(env, "/orders", "POST", { programmeId: programme.id })).status,
    200,
  );
  assert.equal(
    (
      await call(
        env,
        `/admin/programmes/${programme.id}`,
        "PATCH",
        { status: "accepted" },
        admin,
      )
    ).status,
    409,
  );
});

test("resuming an uncollected empty programme permits first collection", async () => {
  const { env, programme } = await pausedProgramme();
  const result = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.programme.status, "accepted");
});

test("resuming a complete programme reuses its existing sources and questions", async () => {
  const { env, programme } = await pausedProgramme("ready");
  const result = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.programme.status, "ready");
  assert.deepEqual(result.body.programme.sources, programme.sources);
  assert.deepEqual(result.body.programme.questions, programme.questions);
});

test("resuming partial knowledge retains it for review rather than restarting collection", async () => {
  const { env, programme } = await pausedProgramme("partial");
  const result = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.programme.status, "needs_review");
  assert.deepEqual(result.body.programme.sources, programme.sources);
});

test("resuming cannot mark unverified V4 knowledge ready", async () => {
  const { env, store, programme } = await pausedProgramme("ready");
  programme.formatVersion = 4;
  await store.programmeSave(programme);
  const result = await call(
    env,
    `/admin/programmes/${programme.id}/resume`,
    "POST",
    undefined,
    admin,
  );
  assert.equal(result.status, 422);
  assert.equal(result.body.code, "WRITTEN_EXAM_REVIEW_REQUIRED");
  assert.equal((await store.programme(programme.id)).status, "paused");
});

test("resuming requires an administrator and a paused programme", async () => {
  const { env, store, programme } = await pausedProgramme();
  assert.equal(
    (
      await call(
        env,
        `/admin/programmes/${programme.id}/resume`,
        "POST",
        undefined,
        user,
      )
    ).status,
    403,
  );
  assert.equal((await store.programme(programme.id)).status, "paused");
  programme.status = "accepted";
  await store.programmeSave(programme);
  assert.equal(
    (
      await call(
        env,
        `/admin/programmes/${programme.id}/resume`,
        "POST",
        undefined,
        admin,
      )
    ).status,
    409,
  );
});
