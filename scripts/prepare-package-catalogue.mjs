// Rebuild a metadata-only supplement from the read-only archive extraction; no network calls.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { programmeCatalogue } from "../lib/programme-catalogue.ts";
import { schoolCatalogue } from "../lib/schools.ts";
import {
  catalogueIndex,
  packageCandidate,
  matchingExisting,
  programmeIdentity,
} from "./package-catalogue.mjs";
const base =
  (process.argv[2] || "work/programme-catalogue/package-2026-10-17").replace(
    /\/$/,
    "",
  ) + "/";
const rows = JSON.parse(readFileSync(base + "rows.json"));
const schoolMap = JSON.parse(readFileSync(base + "school-map.json"));
const meta = JSON.parse(readFileSync(base + "zip-metadata.json"));
const previousCoverage = JSON.parse(
  readFileSync("lib/programme-catalogue-coverage.json"),
);
const baseline = programmeCatalogue.filter(
  (e) => e.sourceArchiveSha256 !== meta.sha256,
);
const bySchool = new Map(
  schoolCatalogue.map((s) => [
    s.id,
    baseline.filter((p) => p.schoolId === s.id),
  ]),
);
const indexes = new Map(
  [...bySchool].map(([id, entries]) => [id, catalogueIndex(entries)]),
);
const blocked = new Map();
const top = JSON.parse(readFileSync("data/programme-catalogues/qs-top10.json"));
for (const [sid, audit] of Object.entries(top.audit)) {
  const arr = Array.isArray(audit?.excluded) ? audit.excluded : [];
  blocked.set(
    sid,
    new Set(
      arr.filter((x) => x.name).map((x) => programmeIdentity(x.name).key),
    ),
  );
}
const groups = new Map(),
  matched = [],
  rejected = [],
  stats = new Map();
for (const r of rows) {
  const sid = schoolMap[r.university_id];
  if (!sid) throw Error("Unmapped school " + r.university_id);
  const s = stats.get(sid) || {
    schoolId: sid,
    rows: 0,
    matched: 0,
    rejected: 0,
    newOptions: 0,
  };
  stats.set(sid, s);
  s.rows++;
  const c = packageCandidate(r, sid);
  let reject = c.reject;
  if (!reject) {
    const old = matchingExisting(c, bySchool.get(sid), indexes.get(sid));
    if (old) {
      matched.push({
        recordId: r.program_id,
        catalogueId: old.id,
        schoolId: sid,
      });
      s.matched++;
      continue;
    }
    if (sid === "california-institute-of-technology-caltech")
      reject = "previously_verified_no_independent_master_admission";
    if (blocked.get(sid)?.has(c.identity.key))
      reject = "previously_verified_excluded_or_paused";
    if (
      schoolCatalogue.find((s) => s.id === sid).top200 &&
      schoolCatalogue.find((s) => s.id === sid).rank <= 10 &&
      !reject
    )
      reject = "top10_unlinked_addition_needs_review";
    // A bare MBA/LLM label cannot identify a route where multiple different awards/paths already exist.
    if (
      /^(?:MBA|EMBA|LLM|MS|MSc|MA)$/i.test(c.rawName) &&
      bySchool
        .get(sid)
        .filter((e) => programmeIdentity(e.name).award === c.identity.award)
        .length > 1
    )
      reject = "ambiguous_award_without_subject";
  }
  if (reject) {
    rejected.push({
      recordId: r.program_id,
      schoolId: sid,
      name: r.program_name_en || r.program_name,
      degree: r.degree,
      reason: reject,
    });
    s.rejected++;
    continue;
  }
  const key = sid + "\0" + c.identity.key;
  if (groups.has(key)) {
    const x = groups.get(key);
    x.sourceRecordIds.push(r.program_id);
    if (!x.nameZh && c.nameZh) x.nameZh = c.nameZh;
    continue;
  }
  groups.set(key, {
    schoolId: sid,
    name: c.name,
    ...(c.nameZh ? { nameZh: c.nameZh } : {}),
    sourceType: "provided-package",
    sourceLabel: meta.archive,
    sourceArchiveSha256: meta.sha256,
    sourceRecordIds: [r.program_id],
    importedAt: "2026-10-17",
  });
  s.newOptions++;
}
const entries = [...groups.values()];
const coverage = [...stats.values()]
  .filter((s) => s.newOptions)
  .map((s) => {
    const old = previousCoverage.find((x) => x.schoolId === s.schoolId);
    return {
      ...old,
      schoolId: s.schoolId,
      completeness: "partial",
      providedPackage: {
        file: meta.archive,
        recordCount: s.rows,
        addedChoices: s.newOptions,
        sourceLinksPresent: false,
      },
      note:
        (old?.note || "").split(
          " Supplemented with named masters from user-provided package;",
        )[0] +
        " Supplemented with named masters from user-provided package; package rows have no official source links and are not independently reverified.",
    };
  });
const reasons = {};
for (const r of rejected) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
const artifact = {
  entries,
  coverage,
  archive: {
    ...meta,
    recordCount: rows.length,
    schoolsWithRecords: stats.size,
  },
  summary: {
    rawRows: rows.length,
    matchedExistingRows: matched.length,
    proposedNewChoices: entries.length,
    packageRowsForNewChoices: entries.reduce(
      (n, e) => n + e.sourceRecordIds.length,
      0,
    ),
    rejectedRows: rejected.length,
    reasons,
  },
  schoolStats: [...stats.values()],
  matchedRecords: matched,
  rejectedRecords: rejected,
};
mkdirSync("data/programme-catalogues", { recursive: true });
writeFileSync(
  "data/programme-catalogues/package-2026-10-17.json",
  JSON.stringify(artifact, null, 2) + "\n",
);
console.log(JSON.stringify(artifact.summary));
