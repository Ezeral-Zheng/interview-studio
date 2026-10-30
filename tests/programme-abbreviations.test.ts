import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { schoolCatalogue, filterSchools } from "../lib/schools";
import {
  programmeCatalogue,
  programmeOptionsForSchool,
  filterProgrammeOptions,
} from "../lib/programme-catalogue";
import { officialAbbreviationsForProgramme } from "../lib/programme-abbreviations";
import { seedProgrammes } from "../lib/seed";

const auditPath = new URL(
  "../data/programme-catalogues/abbreviations/hk-sg-audit.json",
  import.meta.url,
);
test("every current Hong Kong and Singapore option has a distinct, explicit abbreviation review outcome", () => {
  const audit = JSON.parse(fs.readFileSync(auditPath, "utf8"));
  const schoolIds = new Set(
    schoolCatalogue
      .filter((s) => ["hk", "sg"].includes(s.region))
      .map((s) => s.id),
  );
  const targets = programmeCatalogue.filter((p) => schoolIds.has(p.schoolId));
  assert.equal(audit.records.length, targets.length);
  assert.deepEqual(
    new Set(audit.records.map((r: { catalogueId: string }) => r.catalogueId)),
    new Set(targets.map((p) => p.id)),
  );
  for (const record of audit.records) {
    assert.ok(
      ["verified", "degree-only", "not-found", "unmatched", "blocked"].includes(
        record.status,
      ),
    );
    assert.ok(record.checkedAt);
    const source = officialAbbreviationsForProgramme(record.catalogueId);
    assert.deepEqual(source?.programmeAbbreviations || [], [
      ...new Set(
        record.programmeAbbreviations.map((a: { value: string }) => a.value),
      ),
    ]);
    if (record.status === "verified")
      assert.ok(record.programmeAbbreviations.length);
    for (const item of [
      ...record.programmeAbbreviations,
      ...record.degreeAbbreviations,
    ]) {
      assert.ok(/^https?:$/.test(new URL(item.sourceUrl).protocol));
      assert.ok(item.evidence && item.value);
      assert.ok(
        item.evidence.toLowerCase().includes(item.value.toLowerCase()),
        item.value,
      );
    }
    assert.ok(
      !source?.programmeAbbreviations.some((a) =>
        ["MA", "MSc", "MS", "MPhil", "MEng", "MRes"].includes(a),
      ),
      record.name,
    );
  }
});
test("official project short names are searchable while AFA retains its existing library identity", () => {
  const polyu = filterSchools("hk", "PolyU")[0];
  const options = programmeOptionsForSchool(seedProgrammes, polyu);
  const afa = filterProgrammeOptions(options, "AFA").find(
    (p) => p.programmeId === "afa",
  );
  assert.ok(afa);
  assert.ok(afa.officialAbbreviations?.some((a) => /AFA/.test(a)));
  assert.equal(
    filterProgrammeOptions(options, "AFA")[0].programmeId,
    "afa",
    "An official AFA match ranks ahead of incidental MA Fashion substrings",
  );
  const hku = filterSchools("hk", "HKU")[0];
  const ecic = filterProgrammeOptions(
    programmeOptionsForSchool([], hku),
    "ECIC",
  );
  assert.ok(
    ecic.some((p) => /Electronic Commerce.*Internet Computing/i.test(p.name)),
  );
  assert.ok(!officialAbbreviationsForProgramme("catalogue-not-verified"));
});
