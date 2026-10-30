// Usage: node --import ./tests/register.mjs --experimental-strip-types scripts/import-programme-catalogue.mjs input.json [...]
// Full rebuild: pass ALL datasets to retain. Use --replace-schools for scoped refreshes.
// Inputs contain only public programme metadata, never applicant materials.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { schoolCatalogue } from "../lib/schools.ts";
import {
  normalizeProgrammeTitle,
  programmeCatalogue,
} from "../lib/programme-catalogue.ts";

const replaceSchools = process.argv.includes("--replace-schools");
const merge = process.argv.includes("--merge");
const refreshPackage = process.argv.includes("--refresh-package");
if ([merge, replaceSchools, refreshPackage].filter(Boolean).length > 1)
  throw new Error("Choose --merge or --replace-schools");
const inputs = process.argv
  .slice(2)
  .filter(
    (arg) =>
      !["--replace-schools", "--merge", "--refresh-package"].includes(arg),
  );
if (!inputs.length)
  throw new Error("Pass one or more programme catalogue JSON files");
const bySchool = new Map(schoolCatalogue.map((s) => [s.id, s]));
const oldByKey = new Map(
  programmeCatalogue.map((e) => [
    e.schoolId + "\0" + normalizeProgrammeTitle(e.name),
    e,
  ]),
);
const entries = new Map();
const coverage = new Map();
const sources = inputs.map((path) => JSON.parse(readFileSync(path, "utf8")));
if (merge || refreshPackage) {
  const hashes = new Set(sources.map((s) => s.archive?.sha256));
  if (
    refreshPackage &&
    (hashes.has(undefined) ||
      sources.some(
        (s) =>
          !s.entries.length ||
          s.entries.some(
            (e) =>
              e.sourceType !== "provided-package" ||
              e.sourceArchiveSha256 !== s.archive.sha256,
          ),
      ))
  )
    throw new Error(
      "Package refresh requires nonempty records with consistent archive checksums",
    );
  sources.unshift({
    entries: refreshPackage
      ? programmeCatalogue.filter((e) => !hashes.has(e.sourceArchiveSha256))
      : programmeCatalogue,
    coverage: JSON.parse(
      readFileSync("lib/programme-catalogue-coverage.json", "utf8"),
    ),
  });
}
if (replaceSchools) {
  const replacing = new Set(
    sources.flatMap((s) => s.coverage.map((c) => c.schoolId)),
  );
  const supplied = new Set(
    sources.flatMap((s) => s.entries.map((e) => e.schoolId)),
  );
  if (
    !replacing.size ||
    [...replacing].some((id) => !bySchool.has(id) || !supplied.has(id)) ||
    [...supplied].some((id) => !replacing.has(id))
  )
    throw new Error(
      "Scoped refresh requires nonempty entries and coverage for exactly the same valid schools",
    );
  const previousCoverage = JSON.parse(
    readFileSync("lib/programme-catalogue-coverage.json", "utf8"),
  );
  sources.unshift({
    entries: programmeCatalogue.filter((e) => !replacing.has(e.schoolId)),
    coverage: previousCoverage.filter((c) => !replacing.has(c.schoolId)),
  });
}
for (const source of sources) {
  for (const e of source.entries) {
    if (!bySchool.has(e.schoolId))
      throw new Error(`Unknown school: ${e.schoolId}`);
    const name = e.name.replace(/\s+/g, " ").trim();
    if (!name || name.length > 200 || /[\x00-\x1f]/.test(name))
      throw new Error(`Invalid title: ${name}`);
    const url = e.sourceUrl ? new URL(e.sourceUrl) : undefined;
    if (url && !/^https?:$/.test(url.protocol))
      throw new Error(`Invalid source: ${e.sourceUrl}`);
    if (
      ![
        "official-directory",
        "existing-catalogue",
        "provided-package",
      ].includes(e.sourceType)
    )
      throw new Error("Missing provenance");
    if (e.sourceType === "provided-package") {
      if (
        !e.sourceLabel ||
        !/^[a-f0-9]{64}$/.test(e.sourceArchiveSha256 || "") ||
        !Array.isArray(e.sourceRecordIds) ||
        !e.sourceRecordIds.length
      )
        throw new Error(
          "Package entries require a filename, checksum and record IDs",
        );
    } else if (!url)
      throw new Error("Official catalogue entries require a source URL");
    const key = e.schoolId + "\0" + normalizeProgrammeTitle(name);
    const previous = entries.get(key);
    const nameZh =
      e.nameZh ||
      previous?.nameZh ||
      (replaceSchools ? oldByKey.get(key)?.nameZh : undefined);
    const priority = {
      "provided-package": 0,
      "existing-catalogue": 1,
      "official-directory": 2,
    };
    if (previous && priority[previous.sourceType] >= priority[e.sourceType])
      continue;
    entries.set(key, {
      id:
        "catalogue-" +
        createHash("sha256").update(key).digest("hex").slice(0, 20),
      schoolId: e.schoolId,
      name,
      ...(nameZh ? { nameZh: nameZh.trim() } : {}),
      ...(url ? { sourceUrl: url.href } : {}),
      sourceType: e.sourceType,
      importedAt: e.importedAt,
      ...(e.sourceLabel ? { sourceLabel: e.sourceLabel } : {}),
      ...(e.sourceArchiveSha256
        ? { sourceArchiveSha256: e.sourceArchiveSha256 }
        : {}),
      ...(e.sourceRecordIds
        ? { sourceRecordIds: [...new Set(e.sourceRecordIds)] }
        : {}),
      ...(e.admissionsNote ? { admissionsNote: e.admissionsNote.trim() } : {}),
    });
  }
  for (const c of source.coverage || []) coverage.set(c.schoolId, c);
}
const data = [...entries.values()].sort(
  (a, b) =>
    a.schoolId.localeCompare(b.schoolId) || a.name.localeCompare(b.name),
);
writeFileSync(
  "lib/programme-catalogue-data.ts",
  'import type { ProgrammeCatalogueEntry } from "./programme-catalogue";\n// Public programme metadata. Provenance and scope: docs/programme-catalogue.md\nexport const programmeCatalogueData: ProgrammeCatalogueEntry[] = ' +
    JSON.stringify(data, null, 2) +
    ";\n",
);
const counts = new Map();
for (const e of data) counts.set(e.schoolId, (counts.get(e.schoolId) || 0) + 1);
const covered = schoolCatalogue.filter((s) => counts.has(s.id));
writeFileSync(
  "lib/programme-catalogue-coverage.json",
  JSON.stringify(
    schoolCatalogue.map((s) => ({
      ...coverage.get(s.id),
      schoolId: s.id,
      count: counts.get(s.id) || 0,
    })),
    null,
    2,
  ) + "\n",
);
const rows = schoolCatalogue.map((s) => {
  const c = coverage.get(s.id);
  return `| ${s.nameZh} | ${counts.get(s.id) || 0} | ${c?.completeness || "unavailable"} | ${c?.sourceUrl ? `[官网](${c.sourceUrl})` : "—"} | ${(c?.note || "").replace(/\|/g, "/").replace(/\s+/g, " ")} |`;
});
writeFileSync(
  "docs/programme-catalogue.md",
  `# 硕士专业选项目录\n\n整理日期：2026-10-17。${covered.length}/${schoolCatalogue.length} 所学校、${data.length} 个去重后的硕士项目选项。\n\n本目录独立于面经库。专业可选不代表已有面经，也不代表该轮招生仍开放。保留 Other 自填。每条记录保存学校、项目名、可用的中文名称、导入日期与来源类型。官网采集保留来源 URL；provided-package 保留资料包文件名、SHA256 和原始条目 ID，链接缺失时不伪造官网来源。有明确申请限制的记录另存 admissionsNote。\n\nexisting-catalogue 为已有港新公共项目清单导入，未逐项重新核验招生状态；official-directory 为此次从院校官网整理。directory 只表示已读取该来源页面中可见的硕士目录，不表示学校所有授课型、研究型、非英语或新项目均已收全；partial 为部分专业；unavailable 为暂未获得可靠项目。QS 前10校的抓取范围与数量见 [专项清单](programme-catalogue-top10.md)；资料包补充结果见 [导入说明](programme-catalogue-package.md)。\n\n没有将本科、博士、证书或纯文凭项目作为硕士选项。专业名称按原文保留，中文名称仅用于检索和展示。已有面经库优先复用；新项目选择传给服务端校验后才创建面经库。\n\nscripts/import-programme-catalogue.mjs 默认全量重建，须传入全部需要保留的公开数据文件；使用 --replace-schools 可仅替换输入覆盖的学校；--merge 可追加并保留既有选项，来源冲突时优先保留官网核验记录；--refresh-package 按同一压缩包校验和刷新该资料包的补充项。输入结构为 entries 与 coverage 数组。ID 由学校及规范化名称稳定生成。机器可读覆盖记录保存在 lib/programme-catalogue-coverage.json。\n\n| 学校 | 项目数 | 目录覆盖 | 来源 | 范围说明 |\n| --- | ---: | --- | --- | --- |\n${rows.join("\n")}\n`,
);
console.log(
  JSON.stringify({
    schools: covered.length,
    totalSchools: schoolCatalogue.length,
    programmes: data.length,
  }),
);
