// Re-run with: node --import ./tests/register.mjs --experimental-strip-types scripts/classify-programme-catalogue.mjs
// Optional metadata hints come only from the user's local source package, never from a remote service.
import fs from "node:fs";
import { programmeCatalogue } from "../lib/programme-catalogue.ts";
import { schoolCatalogue } from "../lib/schools.ts";
import {
  classifyProgramme,
  programmeCategories,
  subjectCategory,
} from "../lib/programme-taxonomy.ts";
const hintsFile = "work/programme-catalogue/taxonomy/package-hints.json";
const hints = fs.existsSync(hintsFile)
  ? JSON.parse(fs.readFileSync(hintsFile, "utf8"))
  : {};
const overridesPath = "lib/programme-subject-overrides.json";
const prior = fs.existsSync(overridesPath)
  ? JSON.parse(fs.readFileSync(overridesPath, "utf8"))
  : {};
const overrides = {},
  counts = {},
  pending = [],
  rows = [];
const labels = new Map(programmeCategories.flatMap((c) => c.subjects));
for (const p of programmeCatalogue) {
  const titleTags = classifyProgramme(p.name, p.nameZh);
  const hint = (p.sourceRecordIds || [])
    .map((id) => hints[id]?.hint || "")
    .join(" ");
  const tags = titleTags.length
    ? titleTags
    : hint
      ? classifyProgramme(p.name, p.nameZh, hint)
      : prior[p.id] || [];
  if (tags.length && !titleTags.length) overrides[p.id] = tags;
  const categories = [...new Set(tags.map((t) => subjectCategory.get(t)))];
  for (const c of categories) counts[c] = (counts[c] || 0) + 1;
  if (!tags.length)
    pending.push({ id: p.id, schoolId: p.schoolId, name: p.name });
  const school = schoolCatalogue.find((s) => s.id === p.schoolId);
  rows.push([
    school.nameZh,
    p.name,
    p.nameZh || "",
    categories
      .map((id) => programmeCategories.find((c) => c.id === id).label)
      .join("；"),
    tags.map((t) => labels.get(t)).join("；"),
    tags.length ? "按名称/院系规则初分" : "待核对",
    p.id,
  ]);
}
fs.writeFileSync(overridesPath, JSON.stringify(overrides, null, 2) + "\n");
fs.mkdirSync("data/programme-catalogues/taxonomy", { recursive: true });
const summary = {
  classifiedAt: "2026-10-17",
  total: programmeCatalogue.length,
  classified: programmeCatalogue.length - pending.length,
  unclassified: pending.length,
  counts,
  pending,
};
fs.writeFileSync(
  "data/programme-catalogues/taxonomy/audit.json",
  JSON.stringify(summary, null, 2) + "\n",
);
const csv = [
  ["学校", "专业原名", "中文名", "大类", "细分类目", "分类状态", "专业ID"],
  ...rows,
];
fs.writeFileSync(
  "data/programme-catalogues/taxonomy/programmes.csv",
  "\uFEFF" +
    csv
      .map((row) =>
        row.map((x) => '"' + x.replaceAll('"', '""') + '"').join(","),
      )
      .join("\n") +
    "\n",
);
console.log(
  JSON.stringify({
    ...summary,
    pending: undefined,
    overrides: Object.keys(overrides).length,
  }),
);
