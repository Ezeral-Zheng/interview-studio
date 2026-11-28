import { ApiError } from "./core";
import { schoolCatalogue, matchesProgrammeSchool } from "./schools";
import {
  programmeCatalogue,
  normalizeProgrammeTitle,
} from "./programme-catalogue";
import { officialAbbreviationsForProgramme } from "./programme-abbreviations";
import type { Programme } from "./types";
import { isHkuCsProgramme } from "./shared-knowledge";

const schools: Record<string, string> = {
  "the-university-of-hong-kong": "HKU",
  "the-hong-kong-university-of-science-and-technology": "HKUST",
  "the-chinese-university-of-hong-kong-cuhk": "CUHK",
  "the-hong-kong-polytechnic-university": "PolyU",
  "city-university-of-hong-kong-cityuhk": "CityU",
  "national-university-of-singapore-nus": "NUS",
  "nanyang-technological-university-singapore-ntu-singapore": "NTU",
  "university-college-london": "UCL",
  "imperial-college-london": "IC",
  "massachusetts-institute-of-technology-mit": "MIT",
};
const genericDegree = /^(msc|ma|mba|meng|ms|phd|mres|mphil|master)$/i;
const compact = (s: string) => s.replace(/[^a-z0-9]/gi, "");
function subject(value: string, school: string): string {
  let v = value
    .trim()
    .replace(new RegExp("^" + school + "[ ·•—–:-]*", "i"), "");
  v = v.replace(/^(?:MSc|MEng|MPhil|MRes|MA|MS)\s*\((.+)\)$/i, "$1");
  if (/^(?:CompSc|CS)$/i.test(v)) return "CS";
  if (genericDegree.test(v)) return "";
  return /^[a-z][a-z0-9&() .-]{0,22}$/i.test(v) && !v.includes(" ")
    ? compact(v).toUpperCase()
    : "";
}
export function buildCollectionKeyword(p: Programme): string {
  if (isHkuCsProgramme(p)) return "HKUCS面经";
  const school = schoolCatalogue.find((s) => matchesProgrammeSchool(p, s));
  const explicit = p.schoolAliases?.find((s) =>
    /^[A-Z][A-Za-z0-9]{1,12}$/.test(s),
  );
  const englishName = school?.name ?? p.school;
  const schoolKey =
    schools[school?.id ?? p.schoolId ?? ""] ??
    explicit ??
    englishName.match(/\(([A-Z]{2,12})\)/)?.[1] ??
    (/^[A-Z]{2,12}$/.test(englishName)
      ? englishName
      : englishName
          .split(/[\s-]+/)
          .filter(
            (w) => /^[A-Za-z]/.test(w) && !/^(the|of|and|at|in)$/i.test(w),
          )
          .map((w) => w[0])
          .join("")
          .toUpperCase());
  const entry = programmeCatalogue.find(
    (e) =>
      e.schoolId === school?.id &&
      normalizeProgrammeTitle(e.name) === normalizeProgrammeTitle(p.name),
  );
  const official = entry
    ? (officialAbbreviationsForProgramme(entry.id)?.programmeAbbreviations ??
      [])
    : [];
  // Prefer a verified subject acronym (ECIC) over a degree wrapper such as
  // MSc(ECom&IComp), whose punctuation-stripped form is not the search acronym.
  const officialSubject = official.find(
    (v) => /^[A-Z][A-Z0-9]{1,11}$/.test(v) && !genericDegree.test(v),
  );
  const explicitSubject = /^(?:MSc|MEng|MPhil|MRes|MA|MS)\s*\(/i.test(
    p.shortName.trim(),
  )
    ? ""
    : subject(p.shortName, schoolKey);
  let programmeKey = /\bComputer Science\b/i.test(p.name)
    ? "CS"
    : [
        explicitSubject,
        officialSubject ?? "",
        p.shortName,
        ...official,
        ...p.aliases,
      ]
        .map((v) => subject(v, schoolKey))
        .find(Boolean);
  if (!programmeKey) {
    const title = p.name
      .replace(/\s*[-–—]\s*.*stream.*$/i, "")
      .replace(
        /^Master(?:s)? of (?:Science|Arts|Engineering|Business Administration)\s*(?:in\s+)?/i,
        "",
      )
      .replace(/^(?:MSc|MEng|MA|MS)\s*(?:in\s+)?/i, "");
    const words = title.match(/[A-Za-z]+/g) ?? [];
    programmeKey = words
      .filter((w) => !/^(and|in|of|the|for|with)$/i.test(w))
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }
  if (!schoolKey || !programmeKey || genericDegree.test(programmeKey))
    throw new ApiError(
      422,
      "SEARCH_ABBREVIATION_REQUIRED",
      "学校或专业缩写尚未明确，请先完善项目简称与学校英文别名",
    );
  return schoolKey + programmeKey + "面经";
}

export function buildCollectionKeywords(p: Programme): [string, string] {
  const interviewNotes = buildCollectionKeyword(p);
  return [interviewNotes, interviewNotes.slice(0, -2) + "面试"];
}
