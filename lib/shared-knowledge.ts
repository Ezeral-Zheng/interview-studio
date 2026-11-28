import { matchesProgrammeSchool, schoolCatalogue } from "./schools";
import type { Programme } from "./types";

export const HKU_SCHOOL_ID = "the-university-of-hong-kong";
export const HKU_CS_KNOWLEDGE_NAME = "Master of Science in Computer Science";

// User policy: all HKU MSc CS tracks use one search and knowledge scope.
// Keep this school-specific; similarly named degrees elsewhere remain separate.
export function isHkuCsName(schoolId: string, name: string): boolean {
  if (schoolId !== HKU_SCHOOL_ID) return false;
  const value = name.normalize("NFKC").trim();
  return (
    /^(?:(?:Master(?:s)? of Science|MSc|MS)\s+(?:in\s+)?)?Computer Science(?:$|\s*[(–—-]|\s+(?:Stream|Track|with\b))/i.test(value) ||
    /^(?:HKU\s*)?(?:MSc\s*\(\s*(?:CompSc|CS)\s*\)|CompSc|CS)$/i.test(value) ||
    /^(?:计算机科学|計算機科學)(?:硕士|碩士)?(?:$|[\s(–—-])/.test(value)
  );
}

export function isHkuCsProgramme(p: Programme): boolean {
  const schoolId = p.schoolId ?? schoolCatalogue.find(
    (s) => matchesProgrammeSchool(p, s),
  )?.id;
  return !!schoolId && isHkuCsName(schoolId, p.name);
}

export function hkuCsSelectionName(name: string): string {
  return /Computer Science|计算机科学|計算機科學/i.test(name)
    ? name
    : HKU_CS_KNOWLEDGE_NAME;
}

export function sharedKnowledgeView(p: Programme): Programme {
  if (!isHkuCsProgramme(p)) return p;
  return {
    ...p,
    name: HKU_CS_KNOWLEDGE_NAME,
    shortName: "CS",
    aliases: [...new Set([...p.aliases, "CS", "CompSc", "Computer Science"])],
    schoolAliases: [...new Set([...(p.schoolAliases ?? []), "HKU"])],
  };
}
