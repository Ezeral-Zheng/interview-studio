import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyProgramme,
  programmeCategories,
  matchesProgrammeSubjects,
} from "../lib/programme-taxonomy";
import {
  programmeCatalogue,
  subjectsForProgramme,
  programmeOptionsForSchool,
} from "../lib/programme-catalogue";
import { filterSchools } from "../lib/schools";
import { seedProgrammes } from "../lib/seed";

test("taxonomy follows all four user-supplied category and subcategory lists", () => {
  assert.deepEqual(
    programmeCategories.map((c) => c.label),
    ["工科", "商科", "理科", "社科"],
  );
  assert.deepEqual(
    programmeCategories.map((c) => c.subjects.length),
    [18, 15, 5, 27],
  );
  assert.equal(
    new Set(programmeCategories.flatMap((c) => c.subjects.map((s) => s[0])))
      .size,
    65,
  );
});
test("degree words do not override subjects, and specialist engineering, finance and communication stay distinct", () => {
  assert.deepEqual(classifyProgramme("Master of Arts in Finance"), ["finance"]);
  assert.deepEqual(classifyProgramme("MSc Chemical Engineering"), [
    "chemical-engineering",
  ]);
  assert.deepEqual(classifyProgramme("MSc Biomedical Engineering"), [
    "bioengineering",
  ]);
  assert.deepEqual(classifyProgramme("MSc Financial Mathematics"), [
    "quant-finance",
  ]);
  assert.deepEqual(classifyProgramme("MSc Business Analytics"), [
    "business-analytics",
  ]);
  assert.deepEqual(classifyProgramme("MSc Data Science"), ["data-science"]);
  assert.deepEqual(classifyProgramme("MA Science Communication"), [
    "science-communication",
  ]);
  assert.deepEqual(classifyProgramme("Master of Architecture"), [
    "architecture",
  ]);
  assert.ok(classifyProgramme("MSc Public Health").includes("public-health"));
  assert.ok(classifyProgramme("MSc Psychology").includes("psychology"));
  assert.deepEqual(classifyProgramme("Master of Philosophy"), []);
});
test("cross-disciplinary programmes remain discoverable in each relevant area; fine filters are OR within a category", () => {
  const tags = classifyProgramme("MSc Economics and Data Science");
  assert.ok(matchesProgrammeSubjects(tags, "business"));
  assert.ok(matchesProgrammeSubjects(tags, "science"));
  assert.ok(
    matchesProgrammeSubjects(tags, "business", ["finance", "economics"]),
  );
  assert.ok(!matchesProgrammeSubjects(tags, "business", ["finance"]));
  assert.ok(!matchesProgrammeSubjects(tags, "engineering"));
  assert.ok(matchesProgrammeSubjects([], ""));
});
test("Chinese and non-English names are categorized without forcing ambiguous entries into a subject", () => {
  assert.ok(classifyProgramme("金融工程硕士").includes("quant-finance"));
  assert.ok(classifyProgramme("Master of Laws", "法學碩士").includes("law"));
  assert.ok(
    classifyProgramme("Ingeniería Química — Máster").includes(
      "chemical-engineering",
    ),
  );
  assert.ok(classifyProgramme("Geschichte — Master").includes("history"));
  assert.deepEqual(classifyProgramme("Master of Studies"), []);
});
test("all assigned subjects are valid and existing AFA knowledge inherits the same catalogue classification", () => {
  const ids = new Set(
    programmeCategories.flatMap((c) => c.subjects.map((s) => s[0])),
  );
  let classified = 0;
  for (const p of programmeCatalogue) {
    const tags = subjectsForProgramme(p);
    if (tags.length) classified++;
    for (const tag of tags) assert.ok(ids.has(tag));
  }
  assert.ok(classified / programmeCatalogue.length > 0.97);
  const polyu = filterSchools("hk", "PolyU")[0];
  const afa = programmeOptionsForSchool(seedProgrammes, polyu).find(
    (p) => p.programmeId === "afa",
  )!;
  assert.ok(afa.subjects?.includes("accounting"));
  assert.ok(afa.subjects?.includes("finance"));
  assert.ok(!afa.subjects?.includes("arts"));
});
