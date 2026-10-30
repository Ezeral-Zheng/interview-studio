import test from "node:test";
import assert from "node:assert/strict";
import {
  programmeIdentity,
  packageCandidate,
  catalogueIndex,
  matchingExisting,
} from "../scripts/package-catalogue.mjs";

test("package matching respects the award while matching prefix/suffix/full-name variants", () => {
  assert.equal(
    programmeIdentity("Master of Science in Finance (S.M.)").key,
    programmeIdentity("Finance", "MSc").key,
  );
  assert.equal(
    programmeIdentity("Anthropology — Master of Liberal Arts (A.L.M.)").key,
    programmeIdentity("Anthropology", "ALM").key,
  );
  assert.notEqual(
    programmeIdentity("Law", "LLM").key,
    programmeIdentity("Law", "MLitt").key,
  );
  const existing = [{ id: "science", name: "Finance MSc" }];
  const c = packageCandidate(
    { program_name_en: "Master of Science in Finance", degree: "MSc" },
    "school",
  );
  assert.equal(
    matchingExisting(c, existing, catalogueIndex(existing))?.id,
    "science",
  );
});

test("research directions roll up to the same named major without duplicate degree labels", () => {
  const a = packageCandidate(
    {
      program_name_en:
        "101 基础医学院 - 071010 生物化学与分子生物学 - 01 糖生物学（学术学位硕士）",
      degree: "学术学位硕士",
    },
    "fudan",
  );
  const b = packageCandidate(
    {
      program_name_en:
        "101 基础医学院 - 071010 生物化学与分子生物学 - 02 其他研究方向（学术学位硕士）",
      degree: "学术学位硕士",
    },
    "fudan",
  );
  assert.equal(a.name, b.name);
  assert.equal(a.name?.match(/学术学位硕士/g)?.length, 1);
  const c = packageCandidate(
    { program_name_en: "教育学（学术学位硕士）", degree: "学术学位硕士" },
    "school",
  );
  assert.equal(c.name, "教育学（学术学位硕士）");
});

test("archive navigation, undergraduate/doctoral mixtures and broken text are not student choices", () => {
  for (const name of [
    "Biology, Bachelor of Arts/Master of Science",
    "2026-2027 Course Catalog Graduate Majors and Concentrations",
    "Computer Science PhD",
    "Boston University Academics BA/MA in Chemistry",
    "ç\u0094ç©¶",
  ])
    assert.ok(
      packageCandidate({ program_name_en: name, degree: "Master" }, "school")
        .reject,
      name,
    );
  assert.ok(
    packageCandidate(
      {
        program_name_en: "School of Engineering",
        degree: "Master's degree (school-level catalogue record)",
      },
      "school",
    ).reject,
  );
  assert.equal(
    packageCandidate(
      { program_name_en: "Bachelor of Civil Law", degree: "BCL" },
      "university-of-oxford",
    ).reject,
    undefined,
  );
});
