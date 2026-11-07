import { schoolData } from "./schools-data";
import type { Programme } from "./types";
export const schoolRegions = [
  { id: "us", label: "美国" },
  { id: "hk", label: "香港" },
  { id: "mo", label: "澳门" },
  { id: "sg", label: "新加坡" },
  { id: "uk", label: "英国" },
  { id: "au", label: "澳洲" },
  { id: "other", label: "其他" },
] as const;
export type SchoolRegion = (typeof schoolRegions)[number]["id"];
export type School = {
  id: string;
  name: string;
  nameZh: string;
  region: SchoolRegion;
  country: string;
  rank: number | null;
  top200: boolean;
  sourceUrl: string;
};
// Keep the imported ranking archive intact; mainland schools are outside the service scope.
export const schoolCatalogue: readonly School[] = schoolData.filter(
  (school) => school.country !== "China (Mainland)",
);
export const rankingEdition = {
  year: 2027,
  checkedAt: "2026-10-16",
  sourceUrl: "https://www.topuniversities.com/qs-top-uni-wur",
};
export function normalizeSchoolText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}
const schoolAliases: Record<string, string[]> = {
  "the-hong-kong-university-of-science-and-technology": [
    "HKUST",
    "港科大",
    "港科",
  ],
  "the-hong-kong-polytechnic-university": ["PolyU", "理大", "港理工", "港理"],
  "the-university-of-hong-kong": ["HKU", "港大"],
  "the-chinese-university-of-hong-kong-cuhk": ["CUHK", "港中文"],
  "city-university-of-hong-kong-cityuhk": ["CityU", "港城", "香港城市大學"],
  "national-university-of-singapore-nus": ["NUS", "新国立"],
  "nanyang-technological-university-singapore-ntu-singapore": [
    "NTU",
    "南洋理工",
  ],
  "imperial-college-london": ["IC", "帝国理工"],
  "the-university-of-new-south-wales-unsw-sydney": ["UNSW"],
};
export function schoolSearchNames(school: School): string[] {
  return [school.name, school.nameZh, ...(schoolAliases[school.id] ?? [])];
}
export function isSchoolOnlyName(value: string, school: School): boolean {
  const key = normalizeSchoolText(value);
  return [school.name, school.nameZh, ...(schoolAliases[school.id] ?? [])].some(
    (name) => normalizeSchoolText(name) === key,
  );
}
export function filterSchools(region: SchoolRegion | "", query = "") {
  const needle = normalizeSchoolText(query);
  return schoolCatalogue.filter(
    (s) =>
      (!region || s.region === region) &&
      (!needle ||
        normalizeSchoolText(
          [s.name, s.nameZh, s.country, ...(schoolAliases[s.id] ?? [])].join(
            " ",
          ),
        ).includes(needle)),
  );
}
export function matchesProgrammeSchool(
  programme: Programme,
  school: School,
): boolean {
  if (programme.schoolId) return programme.schoolId === school.id;
  return [school.name, school.nameZh, ...(schoolAliases[school.id] ?? [])].some(
    (name) =>
      normalizeSchoolText(name) === normalizeSchoolText(programme.school),
  );
}
export function programmesForSchool(
  programmes: Programme[],
  school: School | undefined,
) {
  return school
    ? programmes.filter((p) => matchesProgrammeSchool(p, school))
    : [];
}
export function resolveProgramme(
  programmes: Programme[],
  school: School | undefined,
  selected: string,
  customName: string,
) {
  const candidates = programmesForSchool(programmes, school);
  if (selected !== "other") return candidates.find((p) => p.id === selected);
  const name = normalizeSchoolText(customName);
  return name
    ? candidates.find((p) =>
        [p.name, p.shortName, ...p.aliases].some(
          (n) => normalizeSchoolText(n) === name,
        ),
      )
    : undefined;
}
