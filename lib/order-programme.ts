import { Store, now } from "./store";
import { ApiError } from "./core";
import {
  schoolCatalogue,
  resolveProgramme,
  normalizeSchoolText,
  matchesProgrammeSchool,
} from "./schools";
import type { Programme } from "./types";
import {
  findCatalogueEntry,
  normalizeProgrammeTitle,
} from "./programme-catalogue";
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
  } else {
    const school = schoolCatalogue.find((s) => s.id === input.schoolId);
    const name =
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
    const programmes = await store.list<Programme>("programmes");
    const existing =
      resolveProgramme(programmes, school, "other", name) ??
      programmes.find(
        (p) =>
          matchesProgrammeSchool(p, school) &&
          normalizeProgrammeTitle(p.name) === normalizeProgrammeTitle(name),
      );
    if (existing) p = existing;
    else {
      const digest = new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(
            school.id + "\0" + normalizeSchoolText(name),
          ),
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
        shortName: name,
        aliases: [],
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
  }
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
  return p;
}
