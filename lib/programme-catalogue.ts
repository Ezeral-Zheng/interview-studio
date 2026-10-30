import { programmeCatalogueData } from "./programme-catalogue-data";
import { officialAbbreviationsForProgramme } from "./programme-abbreviations";
import subjectOverrides from "./programme-subject-overrides.json" with { type: "json" };
import {
  classifyProgramme,
  type ProgrammeSubjectId,
} from "./programme-taxonomy";
import {
  normalizeSchoolText,
  programmesForSchool,
  schoolCatalogue,
  type School,
} from "./schools";
import type { Programme } from "./types";
export type ProgrammeCatalogueEntry = {
  id: string;
  schoolId: string;
  name: string;
  nameZh?: string;
  sourceUrl?: string;
  importedAt: string;
  sourceType: "existing-catalogue" | "official-directory" | "provided-package";
  sourceLabel?: string;
  sourceArchiveSha256?: string;
  sourceRecordIds?: string[];
  admissionsNote?: string;
};
export type ProgrammeOption = {
  id: string;
  name: string;
  nameZh?: string;
  programmeId?: string;
  catalogueId?: string;
  subjects?: ProgrammeSubjectId[];
  officialAbbreviations?: string[];
  officialDegreeAbbreviations?: string[];
};
const overrides = subjectOverrides as Record<string, ProgrammeSubjectId[]>;
const subjectCache = new Map<string, ProgrammeSubjectId[]>();
export function subjectsForProgramme(entry: {
  id: string;
  name: string;
  nameZh?: string;
}) {
  const key = `${entry.id}\0${entry.name}\0${entry.nameZh || ""}`;
  let subjects = subjectCache.get(key);
  if (!subjects) {
    subjects = classifyProgramme(entry.name, entry.nameZh);
    if (!subjects.length) subjects = overrides[entry.id] || [];
    subjectCache.set(key, subjects);
  }
  return subjects;
}
const availableSchoolIds = new Set(schoolCatalogue.map((school) => school.id));
export const programmeCatalogue: readonly ProgrammeCatalogueEntry[] =
  programmeCatalogueData.filter((entry) =>
    availableSchoolIds.has(entry.schoolId),
  );
export function normalizeProgrammeTitle(name: string) {
  return normalizeSchoolText(
    name
      .replace(/&/g, " and ")
      .replace(/\bmaster(?:s|['’]s)? of science\b/gi, "MSc")
      .replace(/\bmaster(?:s|['’]s)? of arts\b/gi, "MA")
      .replace(/\bmaster(?:s|['’]s)? of business administration\b/gi, "MBA")
      .replace(/\bmaster(?:s|['’]s)? of engineering\b/gi, "MEng")
      .replace(/\b(MSc|MA|MBA|MEng)\s+in\s+/gi, "$1 "),
  );
}
export function programmeOptionsForSchool(
  programmes: Programme[],
  school?: School,
) {
  if (!school) return [];
  const known = programmesForSchool(programmes, school);
  const entries = programmeCatalogue.filter((p) => p.schoolId === school.id);
  const taken = new Set<string>();
  const options: ProgrammeOption[] = known.map((p) => {
    taken.add(normalizeProgrammeTitle(p.name));
    const entry = entries.find(
      (e) =>
        normalizeProgrammeTitle(e.name) === normalizeProgrammeTitle(p.name),
    );
    return {
      id: p.id,
      name: p.name,
      nameZh: entry?.nameZh,
      programmeId: p.id,
      subjects: subjectsForProgramme(entry || p),
      officialAbbreviations: entry
        ? officialAbbreviationsForProgramme(entry.id)?.programmeAbbreviations
        : undefined,
      officialDegreeAbbreviations: entry
        ? officialAbbreviationsForProgramme(entry.id)?.degreeAbbreviations
        : undefined,
    };
  });
  for (const entry of entries) {
    const key = normalizeProgrammeTitle(entry.name);
    if (taken.has(key)) continue;
    taken.add(key);
    options.push({
      id: entry.id,
      name: entry.name,
      nameZh: entry.nameZh,
      catalogueId: entry.id,
      subjects: subjectsForProgramme(entry),
      officialAbbreviations: officialAbbreviationsForProgramme(entry.id)
        ?.programmeAbbreviations,
      officialDegreeAbbreviations: officialAbbreviationsForProgramme(entry.id)
        ?.degreeAbbreviations,
    });
  }
  return options.sort((a, b) => a.name.localeCompare(b.name, "en"));
}
export function findCatalogueEntry(id: string) {
  return programmeCatalogue.find((p) => p.id === id);
}
export function filterProgrammeOptions(
  options: ProgrammeOption[],
  query: string,
) {
  const needle = normalizeSchoolText(query);
  const titleNeedle = normalizeProgrammeTitle(query);
  const exactShortName = (option: ProgrammeOption) =>
    option.officialAbbreviations?.some(
      (abbreviation) =>
        normalizeSchoolText(abbreviation) === needle ||
        abbreviation
          .split(/[^\p{L}\p{N}]+/u)
          .some((part) => normalizeSchoolText(part) === needle),
    ) || false;
  return !needle
    ? options
    : options
        .filter(
          (p) =>
            normalizeSchoolText(
              [
                p.name,
                p.nameZh || "",
                ...(p.officialAbbreviations || []),
                ...(p.officialDegreeAbbreviations || []),
              ].join(" "),
            ).includes(needle) ||
            normalizeProgrammeTitle(p.name).includes(titleNeedle),
        )
        .sort((a, b) => Number(exactShortName(b)) - Number(exactShortName(a)));
}
