import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { programmeCatalogue } from "../lib/programme-catalogue";
import { schoolCatalogue } from "../lib/schools";

test("scoped catalogue refresh replaces one school's stale options and preserves all others", () => {
  const root = mkdtempSync(join(tmpdir(), "interview-catalogue-import-"));
  try {
    mkdirSync(join(root, "lib"));
    mkdirSync(join(root, "docs"));
    const schoolId = "national-university-of-singapore-nus";
    const retained = programmeCatalogue.filter((p) => p.schoolId !== schoolId);
    const old = programmeCatalogue.find(
      (p) => p.schoolId === schoolId && p.nameZh,
    )!;
    assert.ok(old, "NUS already has Chinese display labels to preserve");
    writeFileSync(
      join(root, "lib/programme-catalogue-coverage.json"),
      JSON.stringify(
        schoolCatalogue.map((s) => ({
          schoolId: s.id,
          count: 1,
          completeness: "partial",
          sourceUrl: s.sourceUrl,
        })),
      ),
    );
    const input = join(root, "input.json");
    writeFileSync(
      input,
      JSON.stringify({
        entries: [
          {
            ...old,
            nameZh: undefined,
            admissionsNote: "Verified eligibility restriction",
          },
        ],
        coverage: [
          {
            schoolId,
            sourceUrl: old.sourceUrl,
            count: 1,
            completeness: "directory",
            note: "Scoped test",
          },
        ],
      }),
    );
    const script = fileURLToPath(
      new URL("../scripts/import-programme-catalogue.mjs", import.meta.url),
    );
    const register = fileURLToPath(new URL("./register.mjs", import.meta.url));
    execFileSync(
      process.execPath,
      [
        "--import",
        register,
        "--experimental-strip-types",
        script,
        "--replace-schools",
        input,
      ],
      { cwd: root },
    );
    const generated = readFileSync(
      join(root, "lib/programme-catalogue-data.ts"),
      "utf8",
    );
    const data = JSON.parse(
      generated.match(
        /programmeCatalogueData: ProgrammeCatalogueEntry\[\] = ([\s\S]*);\s*$/,
      )![1],
    );
    assert.deepEqual(
      data.filter((p: { schoolId: string }) => p.schoolId !== schoolId),
      retained,
    );
    const refreshed = data.filter(
      (p: { schoolId: string }) => p.schoolId === schoolId,
    );
    assert.equal(refreshed.length, 1);
    assert.equal(refreshed[0].id, old.id);
    assert.equal(refreshed[0].nameZh, old.nameZh);
    assert.equal(
      refreshed[0].admissionsNote,
      "Verified eligibility restriction",
    );
    const before = readFileSync(
      join(root, "lib/programme-catalogue-data.ts"),
      "utf8",
    );
    writeFileSync(
      input,
      JSON.stringify({ entries: [], coverage: [{ schoolId }] }),
    );
    assert.throws(() =>
      execFileSync(
        process.execPath,
        [
          "--import",
          register,
          "--experimental-strip-types",
          script,
          "--replace-schools",
          input,
        ],
        { cwd: root, stdio: "pipe" },
      ),
    );
    assert.equal(
      readFileSync(join(root, "lib/programme-catalogue-data.ts"), "utf8"),
      before,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("URL-free package refresh keeps official links, removes stale package choices and requires provenance", () => {
  const root = mkdtempSync(join(tmpdir(), "interview-package-import-"));
  try {
    mkdirSync(join(root, "lib"));
    mkdirSync(join(root, "docs"));
    writeFileSync(
      join(root, "lib/programme-catalogue-coverage.json"),
      JSON.stringify(
        schoolCatalogue.map((s) => ({
          schoolId: s.id,
          count: 1,
          completeness: "partial",
        })),
      ),
    );
    const imported = programmeCatalogue.find(
      (p) => p.sourceType === "provided-package",
    )!;
    const official = programmeCatalogue.find(
      (p) => p.sourceType === "official-directory",
    )!;
    assert.ok(imported?.sourceArchiveSha256);
    const source = {
      sourceType: "provided-package",
      sourceLabel: "fixture.zip",
      sourceArchiveSha256: imported.sourceArchiveSha256,
      sourceRecordIds: ["fixture-record"],
      importedAt: "2026-10-17",
    };
    const unique = {
      ...source,
      schoolId: imported.schoolId,
      name: "Distinct package import fixture MSc",
    };
    const input = join(root, "input.json");
    const body = {
      archive: { sha256: imported.sourceArchiveSha256 },
      entries: [
        { ...source, schoolId: official.schoolId, name: official.name },
        unique,
      ],
      coverage: [],
    };
    const script = fileURLToPath(
      new URL("../scripts/import-programme-catalogue.mjs", import.meta.url),
    );
    const register = fileURLToPath(new URL("./register.mjs", import.meta.url));
    const run = () =>
      execFileSync(
        process.execPath,
        [
          "--import",
          register,
          "--experimental-strip-types",
          script,
          "--refresh-package",
          input,
        ],
        { cwd: root, stdio: "pipe" },
      );
    writeFileSync(input, JSON.stringify(body));
    run();
    const result = readFileSync(
      join(root, "lib/programme-catalogue-data.ts"),
      "utf8",
    );
    const data = JSON.parse(
      result.match(
        /programmeCatalogueData: ProgrammeCatalogueEntry\[\] = ([\s\S]*);\s*$/,
      )![1],
    );
    assert.deepEqual(
      data.find((p: { id: string }) => p.id === official.id),
      official,
    );
    const added = data.filter(
      (p: { sourceArchiveSha256?: string }) =>
        p.sourceArchiveSha256 === imported.sourceArchiveSha256,
    );
    assert.equal(added.length, 1);
    assert.equal(added[0].name, unique.name);
    assert.equal(added[0].sourceUrl, undefined);
    assert.deepEqual(added[0].sourceRecordIds, ["fixture-record"]);
    body.entries[1].sourceRecordIds = [];
    writeFileSync(input, JSON.stringify(body));
    assert.throws(run);
    assert.equal(
      readFileSync(join(root, "lib/programme-catalogue-data.ts"), "utf8"),
      result,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
