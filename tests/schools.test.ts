import test from "node:test";
import assert from "node:assert/strict";
import {
  schoolCatalogue,
  filterSchools,
  resolveProgramme,
  programmesForSchool,
  rankingEdition,
} from "../lib/schools";
import { seedProgrammes } from "../lib/seed";
import { schoolData } from "../lib/schools-data";

test("QS archive stays complete while selectable schools exclude mainland China and retain Macau supplements", () => {
  assert.equal(rankingEdition.year, 2027);
  const ranked = schoolCatalogue.filter((s) => s.top200);
  assert.equal(schoolData.filter((s) => s.top200).length, 200);
  assert.equal(ranked.length, 190);
  assert.equal(schoolCatalogue.length, 192);
  assert.ok(schoolCatalogue.every((s) => s.country !== "China (Mainland)"));
  assert.equal(filterSchools("", "北京大学").length, 0);
  assert.equal(
    new Set(schoolCatalogue.map((s) => s.id)).size,
    schoolCatalogue.length,
  );
  assert.ok(ranked.every((s) => s.rank! >= 1 && s.rank! <= 200));
  assert.equal(ranked[0].name, "Massachusetts Institute of Technology (MIT)");
  assert.equal(ranked.at(-1)!.rank, 200);
  assert.equal(filterSchools("mo").length, 2);
  assert.ok(filterSchools("mo").every((s) => !s.top200 && s.rank === null));
});
test("each region filters accurately, including other; search accepts Chinese, English and aliases", () => {
  const expected = { us: 38, hk: 5, mo: 2, sg: 2, uk: 28, au: 13, other: 104 };
  for (const [id, count] of Object.entries(expected))
    assert.equal(
      filterSchools(id as Parameters<typeof filterSchools>[0]).length,
      count,
      id,
    );
  assert.equal(filterSchools("hk", "PolyU")[0].nameZh, "香港理工大学");
  assert.equal(filterSchools("hk", "香港理工")[0].nameZh, "香港理工大学");
  assert.equal(filterSchools("us", "stanford")[0].nameZh, "斯坦福大学");
  assert.equal(filterSchools("uk", "斯坦福").length, 0);
});
test("programme choices belong to the selected school and Other reuses exact existing titles", () => {
  const polyu = filterSchools("hk", "PolyU")[0],
    hkust = filterSchools("hk", "HKUST")[0];
  assert.deepEqual(
    programmesForSchool(seedProgrammes, polyu).map((p) => p.id),
    ["afa"],
  );
  assert.equal(
    resolveProgramme(seedProgrammes, hkust, "afa", "")?.id,
    undefined,
  );
  assert.equal(
    resolveProgramme(
      seedProgrammes,
      polyu,
      "other",
      "  MSc in Accounting and Finance Analytics  ",
    )?.id,
    "afa",
  );
  assert.equal(
    resolveProgramme(seedProgrammes, polyu, "other", "New exact programme"),
    undefined,
  );
});

test("international school aliases do not count as evidence for an unrelated programme", async () => {
  const { assessCollectedKnowledge } = await import("../lib/collection");
  const p = {
    ...seedProgrammes[0],
    id: "mit-test",
    school: "麻省理工学院",
    name: "Master of Finance",
    shortName: "Master of Finance",
    aliases: [],
    schoolAliases: ["Massachusetts Institute of Technology (MIT)"],
  };
  const source = {
    id: "s",
    title: "Massachusetts Institute of Technology (MIT) interview",
    excerpt: "Computer Science project and self introduction",
    url: "https://www.xiaohongshu.com/explore/aaaaaaaaaaaaaaaaaaaaaaaa",
    type: "test",
  };
  assert.equal(assessCollectedKnowledge(p, [source], []).sources.length, 0);
  const matching = {
    ...source,
    excerpt: "Master of Finance interview project and self introduction",
  };
  assert.equal(assessCollectedKnowledge(p, [matching], []).sources.length, 1);
});
