import { Store, now } from "./store";
import { ApiError } from "./core";
import { assertProgrammeAvailable } from "./programme-availability";
import {
  schoolCatalogue,
  normalizeSchoolText,
  matchesProgrammeSchool,
  isSchoolOnlyName,
} from "./schools";
import type { Programme } from "./types";
import {
  programmeCatalogue,
  findCatalogueEntry,
  normalizeProgrammeTitle,
} from "./programme-catalogue";
import { officialAbbreviationsForProgramme } from "./programme-abbreviations";
import {
  HKU_CS_KNOWLEDGE_NAME,
  hkuCsSelectionName,
  isHkuCsName,
  isHkuCsProgramme,
} from "./shared-knowledge";
const genericDegree = /^(msc|ma|mba|meng|ms|phd|mres|mphil)$/i;
// These audited streams only confirm the parent abbreviation, never their own identity.
// Source: data/programme-catalogues/abbreviations/hk-sg-audit.json.
const aliasCache = new Map<string, string[]>();
const parentOnlyAbbreviations = new Set([
  "catalogue-406310ca2393ba62c4ce",
  "catalogue-74e60d9283aefc860e4a",
  "catalogue-6f681a275361e20b1e13",
  "catalogue-b087d9a5acc8b4ba44eb",
  "catalogue-a1f2fba4ac963ba3cd0e",
  "catalogue-2ca5a2d42f85b6389be0",
  "catalogue-77a145d38b99f7c05042",
  "catalogue-832d3f7ffdb5175b003e",
  "catalogue-bc516d369383c72b521f",
  "catalogue-067eb61453dfdc9a08a6",
  "catalogue-623517425ee26bdbccc4",
  "catalogue-4302e8201bce3d454569",
  "catalogue-e14acf03de596f69860d",
  "catalogue-d59f206fa39e3c94d731",
]);
function confirmedAliases(entry: {
  id: string;
  schoolId: string;
  name: string;
}) {
  if (parentOnlyAbbreviations.has(entry.id)) return [];
  const cached = aliasCache.get(entry.id);
  if (cached) return cached;
  const aliases = (
    officialAbbreviationsForProgramme(entry.id)?.programmeAbbreviations || []
  ).filter((alias) => {
    const key = normalizeProgrammeTitle(alias);
    if (genericDegree.test(key)) return false;
    const matches = new Set(
      programmeCatalogue
        .filter(
          (other) =>
            other.schoolId === entry.schoolId &&
            (
              officialAbbreviationsForProgramme(other.id)
                ?.programmeAbbreviations || []
            ).some((a) => normalizeProgrammeTitle(a) === key),
        )
        .map((other) => normalizeProgrammeTitle(other.name)),
    );
    return matches.size === 1;
  });
  aliasCache.set(entry.id, aliases);
  return aliases;
}
export async function resolveOrderProgramme(
  store: Store,
  input: Record<string, unknown>,
): Promise<Programme> {
  if (input.catalogueId !== undefined) {
    if (
      typeof input.catalogueId !== "string" ||
      input.programmeId ||
      input.programmeName
    )
      throw new ApiError(400, "INVALID_PROGRAMME", "专业选择无效，请重新选择");
    const entry = findCatalogueEntry(input.catalogueId);
    if (!entry || entry.schoolId !== input.schoolId)
      throw new ApiError(
        400,
        "INVALID_PROGRAMME",
        "学校与所选专业不一致，请重新选择",
      );
    return resolveOrderProgramme(store, {
      schoolId: entry.schoolId,
      programmeName: entry.name,
    });
  }
  let p: Programme;
  let selectedName: string | undefined;
  if (input.programmeId && input.programmeId !== "other") {
    if (typeof input.programmeId !== "string" || input.programmeId.length > 100)
      throw new ApiError(400, "INVALID_PROGRAMME", "专业选择无效");
    p = await store.programme(input.programmeId);
    if (input.schoolId) {
      const school = schoolCatalogue.find((s) => s.id === input.schoolId);
      if (!school || !matchesProgrammeSchool(p, school))
        throw new ApiError(
          400,
          "INVALID_SCHOOL",
          "学校与所选专业不一致，请重新选择",
        );
    }
    const canonicalSchool = schoolCatalogue.find((school) =>
      matchesProgrammeSchool(p, school),
    );
    if (canonicalSchool)
      return resolveOrderProgramme(store, {
        schoolId: canonicalSchool.id,
        programmeName: p.name,
      });
  } else {
    const school = schoolCatalogue.find((s) => s.id === input.schoolId);
    let name =
      typeof input.programmeName === "string" ? input.programmeName.trim() : "";
    if (!school)
      throw new ApiError(400, "INVALID_SCHOOL", "请从学校列表中选择目标学校");
    if (
      !normalizeSchoolText(name) ||
      name.length > 200 ||
      /[\x00-\x1f]/.test(name)
    )
      throw new ApiError(
        400,
        "INVALID_PROGRAMME",
        "请填写不超过200字的完整专业名称",
      );
    if (isSchoolOnlyName(name, school))
      throw new ApiError(
        400,
        "INVALID_PROGRAMME",
        "请填写专业名称，不能仅填写学校名称或简称",
      );
    const entries = programmeCatalogue.filter(
      (entry) => entry.schoolId === school.id,
    );
    const key = normalizeProgrammeTitle(name);
    const exact = entries.find(
      (entry) => normalizeProgrammeTitle(entry.name) === key,
    );
    const aliasMatches = entries.filter((entry) =>
      confirmedAliases(entry).some(
        (alias) => normalizeProgrammeTitle(alias) === key,
      ),
    );
    const catalogue =
      exact ||
      (new Set(aliasMatches.map((entry) => normalizeProgrammeTitle(entry.name)))
        .size === 1
        ? aliasMatches[0]
        : undefined);
    if (catalogue) name = catalogue.name;
    const sharedCs = isHkuCsName(school.id, name);
    if (sharedCs) {
      selectedName = hkuCsSelectionName(name);
      name = HKU_CS_KNOWLEDGE_NAME;
    }
    const canonicalKey = normalizeProgrammeTitle(name);
    const mapped = await store.first<{ programme_id: string }>(
      "SELECT programme_id FROM programme_keys WHERE school_id=? AND canonical_key=?",
      school.id,
      canonicalKey,
    );
    const programmes = await store.list<Programme>("programmes");
    const matches = programmes.filter(
      (p) =>
        matchesProgrammeSchool(p, school) &&
        ((sharedCs && isHkuCsProgramme(p)) ||
          normalizeProgrammeTitle(p.name) === canonicalKey ||
          (!genericDegree.test(canonicalKey) &&
            !entries.some(
              (entry) =>
                (
                  officialAbbreviationsForProgramme(entry.id)
                    ?.programmeAbbreviations || []
                ).some(
                  (alias) => normalizeProgrammeTitle(alias) === canonicalKey,
                ) &&
                !confirmedAliases(entry).some(
                  (alias) => normalizeProgrammeTitle(alias) === canonicalKey,
                ),
            ) &&
            [p.shortName, ...p.aliases].some(
              (alias) => normalizeProgrammeTitle(alias) === canonicalKey,
            ))),
    );
    const fullMatches = matches
      .filter((p) => normalizeProgrammeTitle(p.name) === canonicalKey)
      .sort(
        (a, b) =>
          Number(b.status === "ready") - Number(a.status === "ready") ||
          a.id.localeCompare(b.id),
      );
    const attemptedScopes = new Set(
      sharedCs && matches.length
        ? (await store.all<{ programme_id: string }>(
            "SELECT programme_id FROM collections WHERE programme_id IN (" +
              matches.map(() => "?").join(",") + ")",
            ...matches.map((candidate) => candidate.id),
          )).map((row) => row.programme_id)
        : [],
    );
    const preferred = sharedCs
        ? matches.sort((a, b) =>
            Number(b.status === "ready") - Number(a.status === "ready") ||
            Number(!!b.sources?.length) - Number(!!a.sources?.length) ||
            Number(attemptedScopes.has(b.id)) - Number(attemptedScopes.has(a.id)) ||
            Number(normalizeProgrammeTitle(b.name) === canonicalKey) -
              Number(normalizeProgrammeTitle(a.name) === canonicalKey) ||
            a.id.localeCompare(b.id),
          )[0]
        : fullMatches[0] || (matches.length === 1 ? matches[0] : undefined);
    const mappedProgramme = mapped
      ? await store.programme(mapped.programme_id)
      : undefined;
    const hasKnowledgeOrAttempt = (candidate: Programme) =>
      candidate.status === "ready" || !!candidate.sources?.length ||
      attemptedScopes.has(candidate.id);
    const existing = mappedProgramme &&
      (!sharedCs || hasKnowledgeOrAttempt(mappedProgramme) ||
        !preferred || !hasKnowledgeOrAttempt(preferred))
      ? mappedProgramme
      : preferred;
    if (existing) p = existing;
    else {
      const digest = new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(school.id + "\0" + canonicalKey),
        ),
      );
      const id =
        "target-" +
        Array.from(digest)
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      const candidate: Programme = {
        id,
        schoolId: school.id,
        school: school.nameZh,
        name,
        shortName: sharedCs
          ? "CS"
          : catalogue ? confirmedAliases(catalogue)[0] || name : name,
        aliases: sharedCs
          ? ["CS", "CompSc", "Computer Science"]
          : catalogue ? confirmedAliases(catalogue) : [],
        schoolAliases: [school.name],
        status: "accepted",
        sourceCount: 0,
        questionCount: 0,
        summary:
          "首次准备项目：付款后查询已收集资料，未收集则启动一次TikHub采集。",
        updatedAt: now(),
        version: 1,
        sources: [],
        questions: [],
      };
      await store.db.batch([
        store.db
          .prepare("INSERT OR IGNORE INTO programmes(id,data) VALUES(?,?)")
          .bind(id, JSON.stringify(candidate)),
        store.db
          .prepare(
            "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,1,data FROM programmes WHERE id=?",
          )
          .bind(id + "-1", id),
      ]);
      p = await store.programme(id);
    }
    await store.run(
      "INSERT OR IGNORE INTO programme_keys(school_id,canonical_key,programme_id) VALUES(?,?,?)",
      school.id,
      canonicalKey,
      p.id,
    );
    if (sharedCs && mapped && mapped.programme_id !== p.id) {
      // Repoint only an untouched empty mapping; a concurrent collection wins.
      await store.run(
        "UPDATE programme_keys SET programme_id=? WHERE school_id=? AND canonical_key=? AND programme_id=? AND NOT EXISTS(SELECT 1 FROM collections WHERE programme_id=programme_keys.programme_id) AND EXISTS(SELECT 1 FROM programmes WHERE id=programme_keys.programme_id AND json_extract(data,'$.status')<>'ready' AND COALESCE(json_array_length(data,'$.sources'),0)=0)",
        p.id, school.id, canonicalKey, mapped.programme_id,
      );
    }
    const canonical = await store.first<{ programme_id: string }>(
      "SELECT programme_id FROM programme_keys WHERE school_id=? AND canonical_key=?",
      school.id,
      canonicalKey,
    );
    p = await store.programme(canonical!.programme_id);
  }
  assertProgrammeAvailable(p);
  if (
    p.status === "pending" &&
    !p.sources?.length &&
    !(await store.first(
      "SELECT programme_id FROM collections WHERE programme_id=?",
      p.id,
    ))
  ) {
    p.status = "accepted";
    p.version++;
    p.updatedAt = now();
    await store.programmePatch(p, p.version - 1);
  }
  if (
    ![
      "ready",
      "accepted",
      "collecting",
      "needs_review",
      "insufficient",
    ].includes(p.status)
  )
    throw new ApiError(
      409,
      "PROGRAMME_NOT_READY",
      "该项目暂时停止接单，请联系运营者",
    );
  // The ID addresses shared knowledge; the order still records the chosen track.
  return selectedName ? { ...p, name: selectedName } : p;
}
