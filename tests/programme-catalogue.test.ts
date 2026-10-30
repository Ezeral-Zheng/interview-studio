import test from "node:test";
import assert from "node:assert/strict";
import {
  programmeCatalogue,
  programmeOptionsForSchool,
  filterProgrammeOptions,
} from "../lib/programme-catalogue";
import { schoolCatalogue, filterSchools } from "../lib/schools";
import { seedProgrammes } from "../lib/seed";
import { setup, call, admin } from "./harness";

const polyu = filterSchools("hk", "PolyU")[0];
const cityu = filterSchools("hk", "City University")[0];
const afaEntry = programmeCatalogue.find(
  (p) =>
    p.schoolId === polyu.id && /Accounting and Finance Analytics/i.test(p.name),
)!;

test("catalogue entries have unique identities, valid schools, bounded titles and traceable sources", () => {
  assert.ok(programmeCatalogue.length > 500);
  assert.equal(
    new Set(programmeCatalogue.map((p) => p.id)).size,
    programmeCatalogue.length,
  );
  const schools = new Set(schoolCatalogue.map((s) => s.id));
  const covered = new Set(programmeCatalogue.map((p) => p.schoolId));
  assert.equal(
    covered.size,
    schools.size,
    "Every listed school needs at least one verified choice",
  );
  for (const p of programmeCatalogue) {
    assert.ok(schools.has(p.schoolId), p.schoolId);
    assert.ok(p.name.length > 0 && p.name.length <= 200, p.name);
    if (p.sourceType === "provided-package") {
      assert.ok(
        p.sourceLabel && /^[a-f0-9]{64}$/.test(p.sourceArchiveSha256 || ""),
      );
      assert.ok(p.sourceRecordIds?.length);
    } else {
      assert.ok(p.sourceUrl);
      assert.ok(/^https?:$/.test(new URL(p.sourceUrl).protocol), p.sourceUrl);
    }
    assert.ok(p.importedAt && p.sourceType);
    // Oxford explicitly classifies BCL and BPhil as master's-level qualifications:
    // https://www.ox.ac.uk/admissions/graduate/courses/taught-courses
    const title =
      p.schoolId === "university-of-oxford"
        ? p.name.replace(
            /\bBachelor of (?:Civil Law|Philosophy)\b/gi,
            "Oxford graduate qualification",
          )
        : p.name;
    assert.ok(
      !/\b(?:Bachelor|PhD|Doctor of|Certificate|Diploma)\b/i.test(title),
      p.name,
    );
  }
});

test("school choices merge the public catalogue with existing knowledge without duplicating AFA", () => {
  const choices = programmeOptionsForSchool(seedProgrammes, polyu);
  const afa = filterProgrammeOptions(
    choices,
    "Accounting and Finance Analytics",
  );
  assert.equal(afa.length, 1);
  assert.equal(afa[0].programmeId, "afa");
  assert.ok(choices.length > 30);
  assert.ok(programmeOptionsForSchool([], cityu).length > 20);
  assert.equal(programmeOptionsForSchool(seedProgrammes, undefined).length, 0);
  assert.ok(
    filterProgrammeOptions(
      choices,
      "MSc in Accounting and Finance Analytics",
    ).some((p) => p.programmeId === "afa"),
  );
  const chinese = choices.find((p) => p.nameZh && p.nameZh.length > 2)!;
  assert.ok(
    filterProgrammeOptions(choices, chinese.nameZh!).some(
      (p) => p.id === chinese.id,
    ),
  );
});

test("a catalogue selection reuses the existing library and rejects mismatched or tampered identities", async () => {
  const { env, sql } = setup();
  const result = await call(env, "/orders", "POST", {
    schoolId: polyu.id,
    catalogueId: afaEntry.id,
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.order.programmeId, "afa");
  for (const body of [
    { schoolId: cityu.id, catalogueId: afaEntry.id },
    { schoolId: polyu.id, catalogueId: "catalogue-missing" },
    { schoolId: polyu.id, catalogueId: afaEntry.id, programmeId: "afa" },
    { schoolId: polyu.id, catalogueId: afaEntry.id, programmeName: "Injected" },
  ])
    assert.equal((await call(env, "/orders", "POST", body)).status, 400);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM collections").get()!.n, 0);
});

test("new catalogue targets create one reusable library without collecting data before payment", async () => {
  const { env, sql } = setup();
  const entry = programmeCatalogue.find((p) => p.schoolId === cityu.id)!;
  const body = { schoolId: cityu.id, catalogueId: entry.id };
  const first = await call(env, "/orders", "POST", body);
  const next = await call(env, "/orders", "POST", body);
  assert.equal(first.status, 200);
  assert.equal(next.body.order.programmeId, first.body.order.programmeId);
  assert.equal(first.body.order.programmeName, entry.name);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM collections").get()!.n, 0);
  const p = (
    await call(
      env,
      "/admin/programmes/" + first.body.order.programmeId,
      "GET",
      undefined,
      admin,
    )
  ).body.programme;
  assert.equal(p.sourceCount, 0);
});

test("catalogue and full degree titles cannot bypass a paused existing library", async () => {
  const { env, sql } = setup();
  await call(env, "/bootstrap");
  const row = sql.prepare("SELECT data FROM programmes WHERE id='afa'").get()!;
  const p = JSON.parse(String(row.data));
  p.status = "paused";
  sql
    .prepare("UPDATE programmes SET data=? WHERE id='afa'")
    .run(JSON.stringify(p));
  const result = await call(env, "/orders", "POST", {
    schoolId: polyu.id,
    catalogueId: afaEntry.id,
  });
  assert.equal(result.status, 409);
});
