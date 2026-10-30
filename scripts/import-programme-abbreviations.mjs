// Validate official evidence and publish a compact lookup without changing catalogue identities.
// Run with node --import ./tests/register.mjs --experimental-strip-types scripts/import-programme-abbreviations.mjs [research.json ...]
import fs from "node:fs";
import { programmeCatalogue } from "../lib/programme-catalogue.ts";
import { schoolCatalogue } from "../lib/schools.ts";
const inputs = process.argv.slice(2);
if (!inputs.length)
  throw new Error("Pass the official abbreviation research JSON files");
const schools = schoolCatalogue.filter((s) => ["hk", "sg"].includes(s.region));
const targets = programmeCatalogue.filter((p) =>
  schools.some((s) => s.id === p.schoolId),
);
const byId = new Map(targets.map((p) => [p.id, p]));
const domainBySchool = {
  "the-university-of-hong-kong": ["hku.hk"],
  "the-hong-kong-university-of-science-and-technology": [
    "hkust.edu.hk",
    "ust.hk",
  ],
  "the-chinese-university-of-hong-kong-cuhk": ["cuhk.edu.hk"],
  "the-hong-kong-polytechnic-university": ["polyu.edu.hk"],
  "city-university-of-hong-kong-cityuhk": ["cityu.edu.hk"],
  "national-university-of-singapore-nus": [
    "nus.edu.sg",
    "tum-asia.edu.sg",
    "duke-nus.edu.sg",
  ],
  "nanyang-technological-university-singapore-ntu-singapore": [
    "ntu.edu.sg",
    "nie.edu.sg",
    "rsis.edu.sg",
    "tum-asia.edu.sg",
  ],
};
const statuses = new Set([
  "verified",
  "degree-only",
  "not-found",
  "unmatched",
  "blocked",
]);
const generic = new Set([
  "MA",
  "MS",
  "MSC",
  "MPHIL",
  "MENG",
  "MRES",
  "MED",
  "MTECH",
  "MMUS",
  "MMED",
  "MSOCSC",
  "MASC",
  "MDES",
  "MARCH",
  "MFA",
]);
const normalized = (s) => s.normalize("NFKC").replace(/\s+/g, " ").trim();
function validatedEvidence(items, schoolId, programmeName) {
  if (!Array.isArray(items))
    throw new Error("Abbreviation evidence must be an array");
  const result = [];
  for (const item of items) {
    if (
      !item ||
      typeof item.value !== "string" ||
      typeof item.evidence !== "string"
    )
      throw new Error("Missing abbreviation value or evidence");
    const value = normalized(item.value),
      evidence = normalized(item.evidence);
    if (!value || value.length > 100 || !evidence || evidence.length > 1500)
      throw new Error("Invalid abbreviation evidence length: " + value);
    const u = new URL(item.sourceUrl);
    if (
      !/^https?:$/.test(u.protocol) ||
      !domainBySchool[schoolId].some(
        (d) => u.hostname === d || u.hostname.endsWith("." + d),
      )
    )
      throw new Error("Unofficial abbreviation source: " + u.href);
    if (
      u.hostname === "tum-asia.edu.sg" ||
      u.hostname.endsWith(".tum-asia.edu.sg")
    ) {
      const isKnownJointProgramme =
        schoolId === "national-university-of-singapore-nus"
          ? /Industrial Chemistry/i.test(programmeName)
          : /Integrated Circuit Design|Green Electronics/i.test(programmeName);
      if (!isKnownJointProgramme)
        throw new Error(
          "TUM partner evidence is limited to confirmed joint programmes",
        );
    }
    if (
      (u.hostname === "duke-nus.edu.sg" ||
        u.hostname.endsWith(".duke-nus.edu.sg")) &&
      !/^Duke-NUS Master of International Translational Medicine$/i.test(
        programmeName,
      )
    )
      throw new Error(
        "Duke-NUS evidence is limited to the NUS-listed joint medical-school programme",
      );
    const escaped = value
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\s+/g, "\\s+");
    if (
      !new RegExp("(?<![a-z0-9])" + escaped + "(?![a-z0-9])", "i").test(
        evidence,
      )
    )
      throw new Error("Evidence does not contain abbreviation: " + value);
    if (!result.some((r) => r.value === value && r.sourceUrl === u.href))
      result.push({ value, sourceUrl: u.href, evidence });
  }
  return result;
}
const records = [],
  compact = {};
const seen = new Set();
for (const path of inputs) {
  const source = JSON.parse(fs.readFileSync(path, "utf8"));
  for (const record of source.records || []) {
    const target = byId.get(record.catalogueId);
    if (
      !target ||
      target.schoolId !== record.schoolId ||
      seen.has(target.id) ||
      !statuses.has(record.status)
    )
      throw new Error(
        "Unknown, duplicate or invalid abbreviation record: " +
          record.catalogueId,
      );
    seen.add(target.id);
    const programmes = validatedEvidence(
      record.programmeAbbreviations,
      target.schoolId,
      target.name,
    );
    let degrees = validatedEvidence(
      record.degreeAbbreviations,
      target.schoolId,
      target.name,
    );
    const specific = programmes.filter(
      (p) => !generic.has(p.value.replace(/[.\s]/g, "").toUpperCase()),
    );
    for (const abbreviation of specific) {
      if (/\b(?:PGD|PGDip|PhD)\b/i.test(abbreviation.value))
        throw new Error(
          "Mixed non-master abbreviation: " +
            abbreviation.value +
            " for " +
            target.name,
        );
    }
    degrees = [...degrees, ...programmes.filter((p) => !specific.includes(p))];
    const status = specific.length
      ? "verified"
      : record.status === "verified"
        ? degrees.length
          ? "degree-only"
          : "not-found"
        : record.status;
    const clean = {
      ...record,
      name: target.name,
      programmeAbbreviations: specific,
      degreeAbbreviations: degrees,
      status,
      checkedAt: "2026-10-17",
    };
    records.push(clean);
    if (specific.length || degrees.length)
      compact[target.id] = {
        programmeAbbreviations: [...new Set(specific.map((p) => p.value))],
        degreeAbbreviations: [...new Set(degrees.map((p) => p.value))],
        sourceUrls: [
          ...new Set([...specific, ...degrees].map((p) => p.sourceUrl)),
        ],
        checkedAt: clean.checkedAt,
      };
  }
}
const missing = targets.filter((p) => !seen.has(p.id));
if (missing.length)
  throw new Error("Missing target records: " + missing.length);
const counts = Object.fromEntries(
  [...statuses].map((s) => [s, records.filter((r) => r.status === s).length]),
);
const perSchool = schools.map((s) => ({
  schoolId: s.id,
  school: s.nameZh,
  total: records.filter((r) => r.schoolId === s.id).length,
  ...Object.fromEntries(
    [...statuses].map((status) => [
      status,
      records.filter((r) => r.schoolId === s.id && r.status === status).length,
    ]),
  ),
}));
const report = {
  checkedAt: "2026-10-17",
  total: records.length,
  counts,
  schools: perSchool,
  note: "Programme-specific official abbreviations are separate from generic degree abbreviations. Absence on checked pages does not prove an abbreviation does not exist. Catalogue IDs and names are preserved.",
  records,
};
const output = "data/programme-catalogues/abbreviations";
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(
  output + "/hk-sg-audit.json",
  JSON.stringify(report, null, 2) + "\n",
);
fs.writeFileSync(
  "lib/programme-abbreviations-data.json",
  JSON.stringify(compact, null, 2) + "\n",
);
const label = {
  verified: "已确认项目缩写",
  "degree-only": "仅确认学位缩写",
  "not-found": "已查页面未找到项目缩写",
  unmatched: "未可靠对应官网项目",
  blocked: "详情核对受阻",
};
const csvRows = [
  [
    "学校",
    "现有专业名",
    "官方专业名",
    "项目官方缩写",
    "学位缩写",
    "核对状态",
    "官方缩写来源",
    "已查看页面",
    "说明",
    "专业ID",
  ],
  ...records.map((r) => [
    schools.find((s) => s.id === r.schoolId).nameZh,
    r.name,
    r.officialName || "",
    [...new Set(r.programmeAbbreviations.map((p) => p.value))].join("；"),
    [...new Set(r.degreeAbbreviations.map((p) => p.value))].join("；"),
    label[r.status],
    [
      ...new Set(
        [...r.programmeAbbreviations, ...r.degreeAbbreviations].map(
          (p) => p.sourceUrl,
        ),
      ),
    ].join("\n"),
    (r.checkedUrls || []).join("\n"),
    r.note || "",
    r.catalogueId,
  ]),
];
fs.writeFileSync(
  output + "/香港新加坡专业官方缩写核对.csv",
  "\uFEFF" +
    csvRows
      .map((row) =>
        row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(","),
      )
      .join("\n") +
    "\n",
);
const lines = [
  "# 香港与新加坡专业官方缩写核对",
  "",
  "核对日期：2026-10-17。范围：香港5校、新加坡2校，共 " +
    records.length +
    " 条现有选项。原专业名称、ID和来源资料保留；本次额外补充官网使用的缩写和核对记录。",
  "",
  "项目专属缩写、通用学位缩写分开保存。MSc / MA / MPhil 等不能据此代表具体项目的独有简称。未找到是对已查页面的描述，不断言学校不存在其他官方写法。",
  "",
  "| 学校 | 现有选项 | 确认项目缩写 | 仅学位缩写 | 已查未找到 | 未可靠匹配 | 详情受阻 |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...perSchool.map(
    (s) =>
      `| ${s.school} | ${s.total} | ${s.verified} | ${s["degree-only"]} | ${s["not-found"]} | ${s.unmatched} | ${s.blocked} |`,
  ),
  "",
  "确认的项目缩写已用于用户端专业搜索，并随选项展示。通用学位缩写保存在核对清单；无法确认的项目继续使用全名。未把学校内部招生编号、网页URL缩写或推导的首字母缩写当作官方项目缩写。",
  "",
  "- [完整CSV](../data/programme-catalogues/abbreviations/香港新加坡专业官方缩写核对.csv)",
  "- [逐项证据及核对状态JSON](../data/programme-catalogues/abbreviations/hk-sg-audit.json)",
  "",
  "## 已确认的项目写法",
  "",
  "| 学校 | 现有专业 | 官网使用缩写与来源 |",
  "| --- | --- | --- |",
  ...records
    .filter((r) => r.programmeAbbreviations.length)
    .map(
      (r) =>
        `| ${schools.find((s) => s.id === r.schoolId).nameZh} | ${r.name.replaceAll("|", "/")} | ${r.programmeAbbreviations.map((a) => `[${a.value.replaceAll("|", "/")}](${a.sourceUrl})`).join("、")} |`,
    ),
];
fs.writeFileSync(
  "docs/programme-abbreviations-hk-sg.md",
  lines.join("\n") + "\n",
);
console.log(
  JSON.stringify({ total: records.length, counts, schools: perSchool }),
);
