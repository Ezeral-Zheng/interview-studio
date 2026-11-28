import test from "node:test";
import assert from "node:assert/strict";
import { setup, call } from "./harness";
import { Store } from "../lib/store";
import { programmeCatalogue, normalizeProgrammeTitle } from "../lib/programme-catalogue";
import { resolveOrderProgramme } from "../lib/order-programme";
import { buildCollectionKeywords } from "../lib/collection-keyword";
import { collectProgramme } from "../lib/collection";
import type { Programme } from "../lib/types";

const hku = "the-university-of-hong-kong";
const tracks = programmeCatalogue.filter(
  (p) => p.schoolId === hku && /\bComputer Science\b/i.test(p.name),
);

async function fixture() {
  const f = setup();
  const store = new Store(f.env);
  await store.init();
  return { ...f, store };
}

test("every HKU CS catalogue track shares one library while orders retain the selected track", async () => {
  const { env, sql } = await fixture();
  assert.ok(tracks.length >= 6);
  const ids = new Set<string>();
  for (const track of tracks) {
    const created = await call(env, "/orders", "POST", {
      schoolId: hku,
      catalogueId: track.id,
    });
    assert.equal(created.status, 200);
    assert.equal(created.body.order.programmeName, track.name);
    ids.add(created.body.order.programmeId);
  }
  assert.equal(ids.size, 1);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM collections").get()!.n, 0);
});

test("HKU CS Other aliases share the catalogue library without merging another subject or school", async () => {
  const { store } = await fixture();
  const [first, second] = await Promise.all(tracks.slice(0, 2).map((track) =>
    resolveOrderProgramme(store, { schoolId: hku, catalogueId: track.id }),
  ));
  assert.equal(first.id, second.id);
  for (const name of ["CS", "HKU CS", "CompSc", "MSc(CompSc)", "MSc Computer Science - New Track"]) {
    const p = await resolveOrderProgramme(store, { schoolId: hku, programmeName: name });
    assert.equal(p.id, first.id, name);
    assert.deepEqual(buildCollectionKeywords(p), ["HKUCS面经", "HKUCS面试"]);
  }
  const otherSubject = await resolveOrderProgramme(store, { schoolId: hku, programmeName: "MSc in Data Science" });
  const otherSchool = await resolveOrderProgramme(store, { schoolId: "national-university-of-singapore-nus", programmeName: "MSc Computer Science" });
  assert.notEqual(otherSubject.id, first.id);
  assert.notEqual(otherSchool.id, first.id);
  for (const name of ["MSc Computer Science Education", "MPhil in Computer Science"]) {
    const distinct = await resolveOrderProgramme(store, { schoolId: hku, programmeName: name });
    assert.notEqual(distinct.id, first.id);
  }
});

test("old per-track keys reuse existing HKU CS knowledge, including direct administrator collection", async () => {
  const { store, env } = await fixture();
  env.TIKHUB_API_KEY = "fake-never-use";
  const seed = await store.programme("afa");
  const cached: Programme = {
    ...seed, id: "cached-hkucs", schoolId: hku, school: "香港大学",
    name: tracks[0].name, shortName: "CS", aliases: ["CompSc"], schoolAliases: ["HKU"],
  };
  const legacy: Programme = {
    ...cached, id: "legacy-cs-track", name: tracks[1].name, status: "accepted",
    sources: [], questions: [], sourceCount: 0, questionCount: 0,
  };
  await store.programmeSave(cached);
  await store.programmeSave(legacy);
  await store.run(
    "INSERT INTO programme_keys(school_id,canonical_key,programme_id) VALUES(?,?,?)",
    hku, normalizeProgrammeTitle(legacy.name), legacy.id,
  );
  await store.run(
    "INSERT INTO programme_keys(school_id,canonical_key,programme_id) VALUES(?,?,?)",
    hku, normalizeProgrammeTitle("Master of Science in Computer Science"), legacy.id,
  );
  const selected = await resolveOrderProgramme(store, { programmeId: legacy.id });
  assert.equal(selected.id, cached.id);
  assert.equal(selected.name, legacy.name);
  let calls = 0;
  const reused = await collectProgramme(store, legacy, "admin", async () => {
    calls++;
    throw Error("Cached HKU CS must not call TikHub");
  });
  assert.equal(reused.id, cached.id);
  assert.equal(reused.name, "Master of Science in Computer Science");
  assert.equal(calls, 0);
});

test("two tracks share the first collection lock and only run the two HKUCS queries", async () => {
  const { store, env, sql } = await fixture();
  env.TIKHUB_API_KEY = "fake-only";
  const p = await resolveOrderProgramme(store, { schoolId: hku, catalogueId: tracks[0].id });
  const sibling = await resolveOrderProgramme(store, { schoolId: hku, catalogueId: tracks[1].id });
  assert.equal(sibling.id, p.id);
  let entered!: () => void, release!: () => void;
  const started = new Promise<void>((r) => { entered = r; });
  const blocked = new Promise<void>((r) => { release = r; });
  const keywords: string[] = [];
  const fetcher: typeof fetch = async (input) => {
    keywords.push(new URL(String(input)).searchParams.get("keyword")!);
    entered();
    await blocked;
    return Response.json({ code: 200, data: { items: [] } });
  };
  const first = collectProgramme(store, p, "student", fetcher);
  await started;
  try {
    await assert.rejects(collectProgramme(store, sibling, "student", fetcher),
      (e: unknown) => (e as { code?: string }).code === "COLLECTION_ALREADY_STARTED");
  } finally { release(); }
  await first;
  assert.deepEqual(keywords, ["HKUCS面经", "HKUCS面试"]);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM collections").get()!.n, 1);
});

test("an older failed track collection is reused instead of billing another first collection", async () => {
  const { store, env } = await fixture();
  env.TIKHUB_API_KEY = "fake-never-use";
  const base = await store.programme("afa");
  const parent: Programme = {
    ...base, id: "cs-untried", schoolId: hku, school: "香港大学",
    name: "Master of Science in Computer Science", shortName: "CS", aliases: [],
    status: "accepted", sources: [], questions: [], sourceCount: 0, questionCount: 0,
  };
  const attempted = { ...parent, id: "z-legacy-attempt", name: tracks[0].name };
  await store.programmeSave(parent);
  await store.programmeSave(attempted);
  await store.run("INSERT INTO collections(programme_id,status,data) VALUES(?,?,?)", attempted.id, "failed", JSON.stringify({ requests: 2 }));
  const selected = await resolveOrderProgramme(store, { schoolId: hku, catalogueId: tracks[1].id });
  assert.equal(selected.id, attempted.id);
  let calls = 0;
  await assert.rejects(collectProgramme(store, selected, "admin", async () => {
    calls++;
    throw Error("Must not repeat a historical collection");
  }), (e: unknown) => (e as { code?: string }).code === "COLLECTION_ALREADY_STARTED");
  assert.equal(calls, 0);
});
