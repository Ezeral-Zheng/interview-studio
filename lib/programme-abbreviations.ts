import abbreviationData from "./programme-abbreviations-data.json" with { type: "json" };

export type OfficialAbbreviation = {
  programmeAbbreviations: string[];
  degreeAbbreviations: string[];
  sourceUrls: string[];
  checkedAt: string;
};
const data = abbreviationData as Record<string, OfficialAbbreviation>;
export function officialAbbreviationsForProgramme(
  catalogueId: string,
): OfficialAbbreviation | undefined {
  return data[catalogueId];
}
