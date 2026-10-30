// Conservative metadata-only import helpers. The original SQLite remains read-only.
import { normalizeProgrammeTitle } from "../lib/programme-catalogue.ts";

const awards = [
  [
    "msc",
    "MSc",
    /\bMaster(?:['’]s|s)? (?:of|in) Science\b|\bM\.?\s?Sc\.?\b|\bM\.?S\.?\b|\bSM\b|\bScM\b/gi,
  ],
  ["ma", "MA", /\bMaster(?:['’]s|s)? (?:of|in) Arts\b|\bM\.?A\.?\b|\bAM\b/gi],
  [
    "meng",
    "MEng",
    /\bMaster(?:['’]s|s)? (?:of|in) Engineering\b|\bM\.?Eng\.?\b|\bME\b/gi,
  ],
  ["mphil", "MPhil", /\bMaster of Philosophy\b|\bM\.?Phil\.?\b/gi],
  [
    "emba",
    "EMBA",
    /\bExecutive Master (?:of|in) Business Administration\b|\bEMBA\b/gi,
  ],
  ["mba", "MBA", /\bMaster (?:of|in) Business Administration\b|\bMBA\b/gi],
  [
    "med",
    "MEd",
    /\bMaster (?:of|in) Education\b|\bM\.?Ed\.?\b|\bEd\.?M\.?\b/gi,
  ],
  ["llm", "LLM", /\bMaster (?:of|in) Laws?\b|\bLL\.?M\.?\b/gi],
  ["mres", "MRes", /\bMaster of Research\b|\bM\.?Res\.?\b/gi],
  ["mst", "MSt", /\bMaster of Studies\b|\bM\.?St\.?\b/gi],
  ["mfa", "MFA", /\bMaster of Fine Arts?\b|\bMFA\b/gi],
  ["mph", "MPH", /\bMaster of Public Health\b|\bMPH\b/gi],
  ["mpp", "MPP", /\bMaster (?:of|in) Public Policy\b|\bMPP\b/gi],
  ["mpa", "MPA", /\bMaster (?:of|in) Public Administration\b|\bMPA\b/gi],
  ["march", "MArch", /\bMaster of Architecture\b|\bM\.?Arch\.?\b/gi],
  ["mfin", "MFin", /\bMaster (?:of|in) Finance\b|\bMFin\b/gi],
  ["mcp", "MCP", /\bMaster of City Planning\b|\bMCP\b/gi],
  ["mup", "MUP", /\bMaster of Urban Planning\b|\bMUP\b/gi],
  ["mmas", "MMSc", /\bMaster of Medical Sciences?\b|\bMMSc\b|\bMMedSci\b/gi],
  ["mmasc", "MASc", /\bMaster of Applied Science\b|\bMASc\b/gi],
  ["mteach", "MTeach", /\bMaster of Teaching\b|\bMTeach\b|\bMT\b/gi],
  ["msw", "MSW", /\bMaster of Social Work\b|\bMSW\b/gi],
  ["mmus", "MMus", /\bMaster of Music\b|\bMMus\b|\bMM\b/gi],
  ["mdes", "MDes", /\bMaster of Design\b|\bMDes\b/gi],
  ["msocsc", "MSocSc", /\bMaster of Social Sciences?\b|\bMSocSc\b|\bMSSc\b/gi],
  ["bcl", "BCL", /\bBachelor of Civil Law\b|\bBCL\b/gi],
  ["bphil", "BPhil", /\bBachelor of Philosophy\b|\bBPhil\b/gi],
  ["mlitt", "MLitt", /\bMaster of Letters\b|\bMLitt\b/gi],
  ["mast", "MASt", /\bMaster of Advanced Study\b|\bMASt\b/gi],
  ["mas", "MAS", /\bMaster of Advanced Studies\b|\bMAS\b/gi],
  ["alm", "ALM", /\bMaster of Liberal Arts\b|\bALM\b/gi],
  ["mps", "MPS", /\bMaster of Professional Studies\b|\bMPS\b/gi],
  ["macc", "MAcc", /\bMaster of Account(?:ing|ancy)\b|\bMAcc(?:t)?\b/gi],
  ["mban", "MBAn", /\bMaster of Business Analytics\b|\bMBAn\b/gi],
  ["msed", "MSEd", /\bMaster of Science in Education\b|\bMSEd\b/gi],
  ["mse", "MSE", /\bMaster of Science in Engineering\b|\bMSE\b/gi],
  ["mls", "MLS", /\bMaster of Legal Studies\b|\bMLS\b/gi],
  ["jsm", "JSM", /\bMaster of the Science of Law\b|\bJSM\b/gi],
];

const normalize = (value) =>
  String(value || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]/gu, "");
const genericMaster =
  /master|ma[iî]tr|mag[ií]ster|mestrado|laurea magistrale|硕士|碩士/iu;
export function programmeIdentity(name, degree = "") {
  let subject = String(name || "")
    .normalize("NFKC")
    .replace(/\b(?:[A-Za-z]\.){2,}(?:[A-Za-z]\.?)?/g, (m) =>
      m.replaceAll(".", ""),
    )
    .replace(
      /\((?:full[- ]time|part[- ]time|online|distance learning)\)/gi,
      " ",
    );
  const found = [];
  // Long/specific awards must be removed before shorter substrings.
  for (const [key, label, re] of [...awards].sort(
    (a, b) => b[2].source.length - a[2].source.length,
  )) {
    re.lastIndex = 0;
    if (re.test(subject)) {
      found.push({ key, label });
      re.lastIndex = 0;
      subject = subject.replace(re, " ");
    }
  }
  if (!found.length) {
    for (const [key, label, re] of awards) {
      re.lastIndex = 0;
      if (re.test(degree)) found.push({ key, label });
    }
  }
  // Equivalent abbrs in the degree field collapse, but distinct awards stay distinct.
  const unique = [...new Map(found.map((x) => [x.key, x])).values()].sort(
    (a, b) => a.key.localeCompare(b.key),
  );
  let award = unique.map((x) => x.key).join("+");
  if (!award && genericMaster.test(degree + " " + name))
    award = /专业学位/.test(degree)
      ? "professional-master"
      : /学术学位/.test(degree)
        ? "academic-master"
        : "master";
  subject = subject
    .replace(
      /\b(?:Master(?:['’]s|s)?\s+(?:degree|programme|program)(?:\s+in)?|Master(?:['’]s|s)?\s+(?:of|in)|Masters?)\b/gi,
      " ",
    )
    .replace(
      /(?:理学|文[学學]|工[学學]|商[学學]|法[学學]|教育|公共管理|专业学位|学术学位)?[硕碩]士(?:[学學]位)?/g,
      " ",
    )
    .replace(/^[\s\p{P}]+/u, "")
    .replace(/^(?:in|of)\b\s*/i, "");
  if (unique.length > 1)
    subject = subject.replace(/\b(?:Dual|Double) Degree\b/gi, "");
  let subjectKey = normalize(subject);
  if (!subjectKey && award === "mba") subjectKey = "businessadministration";
  if (!subjectKey && award === "emba")
    subjectKey = "executivebusinessadministration";
  if (!subjectKey && award === "llm") subjectKey = "law";
  if (!subjectKey)
    subjectKey =
      {
        march: "architecture",
        mfin: "finance",
        mban: "businessanalytics",
        mph: "publichealth",
        mpp: "publicpolicy",
        mpa: "publicadministration",
        med: "education",
        mcp: "cityplanning",
        mup: "urbanplanning",
        mfa: "fineart",
        mteach: "teaching",
        mmus: "music",
        mdes: "design",
        macc: "accounting",
        msw: "socialwork",
        bcl: "civillaw",
        bphil: "philosophy",
      }[award] || "";
  return {
    subject: subjectKey,
    award,
    label: unique.map((x) => x.label).join(" + "),
    key: award + "\0" + subjectKey,
    hasAwardInName: awards.some(([, , re]) => {
      re.lastIndex = 0;
      return re.test(name);
    }),
  };
}

export function packageCandidate(row, schoolId) {
  let name = String(row.program_name_en || row.program_name || "")
    .replace(/\s+/g, " ")
    .trim();
  // Chinese research-direction rows roll up to their named department/major, not a new degree per topic.
  if (/[\u3400-\u9fff]/.test(name))
    name = name
      .replace(/(\b\d{6}\s+.+?)\s*[-–]\s*\d{2}\s+.*$/, "$1")
      .replace(
        /\s*[-–]\s*[^\[\]()（）]+\s*(?=\[(?:学术|专业)学位\].*方向\d+)/,
        " ",
      )
      .replace(/,\s*方向\d+/g, "")
      .replace(/\s*[-–]\s*[^()（）]+\s*(?=\((?:[^()]*)方向\d+\))/, " ");
  const degree = String(row.degree || "");
  if (!name || name.length > 200 || /[\x00-\x1f\x7f-\x9f\ufffd]/.test(name))
    return { reject: "invalid_or_unreadable_title" };
  if (
    /school-level catalogue|招生网|招生網|研究生招生|Course Catalog|Graduate Majors and Concentrations|Find a programme|^Announcement of|Entrance Examination|招生专业目录/i.test(
      name + " " + degree,
    ) ||
    /^(?:Home|Programmes?|Programs?)$/i.test(name) ||
    (/^(?:Department of|Graduate School)/i.test(name) && !name.includes("|"))
  )
    return { reject: "department_or_navigation_only" };
  const graduateOxford =
    schoolId === "university-of-oxford" &&
    /\b(?:BCL|BPhil|Bachelor of Civil Law|Bachelor of Philosophy)\b/i.test(
      name + " " + degree,
    );
  const checkedName = graduateOxford
    ? name.replace(/Bachelor of (?:Civil Law|Philosophy)/gi, "")
    : name;
  if (
    /\b(?:Bachelor|Doctor|Ph\.?D|DPhil|JD|MD|DVM|Certificate|Diploma|Undergraduate)\b|博士|学士|學士|本科/iu.test(
      checkedName,
    ) ||
    /PhD|PHD|DPhil|博士/i.test(degree)
  )
    return { reject: "non_independent_master_or_mixed_qualification" };
  if (/\b(?:BA|BS|BSc|BEng|BArch)\b\s*[\/+]/i.test(checkedName))
    return { reject: "non_independent_master_or_mixed_qualification" };
  const identity = programmeIdentity(name, degree);
  if (!identity.award || !identity.subject)
    return { reject: "master_degree_or_subject_unclear" };
  if (!identity.hasAwardInName && identity.label)
    name = /[\u3400-\u9fff]/.test(name)
      ? `${name}（${identity.label}）`
      : `${name} (${identity.label})`;
  else if (
    !identity.hasAwardInName &&
    !/[硕碩]士/.test(name) &&
    ["academic-master", "professional-master"].includes(identity.award)
  )
    name +=
      identity.award === "academic-master"
        ? "（学术学位硕士）"
        : "（专业学位硕士）";
  if (name.length > 200) return { reject: "invalid_or_unreadable_title" };
  const nameZh =
    !/[\u3400-\u9fff]/.test(name) &&
    row.program_name &&
    /[\u3400-\u9fff]/.test(row.program_name) &&
    row.program_name !== row.program_name_en
      ? row.program_name.trim()
      : undefined;
  return {
    name,
    nameZh,
    identity,
    rawName: row.program_name_en || row.program_name,
  };
}

export function matchingExisting(candidate, entries, index) {
  const exact =
    index.exact.get(normalizeProgrammeTitle(candidate.name)) ||
    index.exact.get(normalizeProgrammeTitle(candidate.rawName));
  if (exact?.length === 1) return exact[0];
  const precise = index.identity.get(candidate.identity.key);
  if (precise?.length === 1) return precise[0];
  const subject = index.subject.get(candidate.identity.subject);
  if (subject?.length === 1) {
    const other = programmeIdentity(subject[0].name);
    if (
      !other.award ||
      ["master", "academic-master", "professional-master"].includes(
        candidate.identity.award,
      )
    )
      return subject[0];
  }
  return undefined;
}

export function catalogueIndex(entries) {
  const index = { exact: new Map(), identity: new Map(), subject: new Map() };
  const add = (map, key, entry) => {
    if (key) map.set(key, [...(map.get(key) || []), entry]);
  };
  for (const entry of entries) {
    const id = programmeIdentity(entry.name);
    add(index.exact, normalizeProgrammeTitle(entry.name), entry);
    add(index.identity, id.key, entry);
    add(index.subject, id.subject, entry);
  }
  return index;
}
