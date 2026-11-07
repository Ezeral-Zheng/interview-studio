import test from "node:test";
import assert from "node:assert/strict";
import { buildCollectionKeyword } from "../lib/collection-keyword";
import {
  extractWrittenExam,
  programmeWrittenExam,
  attachWrittenExam,
} from "../lib/written-exam";
import { makeProgrammeSummary } from "../lib/programme-summary";
import { reportDocx } from "../lib/report-docx";
import { makeSampleReport } from "../lib/sample";
import { unzipSync, strFromU8 } from "fflate";
import type { Programme } from "../lib/types";

const p: Programme = {
  id: "hku-cs",
  school: "香港大学",
  schoolId: "the-university-of-hong-kong",
  name: "Master of Science in Computer Science - General Stream",
  shortName: "MSc",
  aliases: ["CS"],
  status: "ready",
  sourceCount: 1,
  questionCount: 1,
  summary: "历史记录",
  version: 1,
  updatedAt: "2026-11-01",
  sources: [
    {
      id: "s1",
      title: "HKU CS面经",
      url: "https://www.xiaohongshu.com/explore/69655d4d0000000022009e26",
      excerpt: "笔试45分钟。面试问自我介绍。",
      type: "学生自述",
    },
  ],
  questions: [
    {
      id: "oral",
      zh: "请介绍自己",
      en: "Introduce yourself",
      theme: "介绍",
      intent: "表达",
      sourceIds: ["s1"],
    },
  ],
};

test("collection keyword concatenates school and subject abbreviations, excluding degree and stream", () => {
  assert.equal(buildCollectionKeyword(p), "HKUCS面经");
  assert.equal(
    buildCollectionKeyword({
      ...p,
      school: "香港科技大学",
      schoolId: "the-hong-kong-university-of-science-and-technology",
      name: "Accounting Finance and Financial Analytics",
      shortName: "AFA",
      aliases: [],
    }),
    "HKUSTAFA面经",
  );
  assert.equal(
    buildCollectionKeyword({ ...p, shortName: "MSc(CompSc)", aliases: [] }),
    "HKUCS面经",
  );
  assert.throws(
    () =>
      buildCollectionKeyword({
        ...p,
        school: "未知学校",
        schoolId: undefined,
        schoolAliases: [],
        name: "未知专业",
        shortName: "MSc",
        aliases: [],
      }),
    /缩写/,
  );
});

test("written recall preserves all numbered questions past summary length and stops at oral section", () => {
  const lines = Array.from(
    { length: 35 },
    (_, i) => `${i + 1}. 编程题${i + 1}：求长度为${i + 2}的数组最大值`,
  );
  const exam = extractWrittenExam([
    {
      sourceId: "s1",
      text:
        "HKUCS面经\n笔试45分钟：\n" +
        lines.join("\n") +
        "\n面试：\n1. 自我介绍\n2. 为什么申请",
    },
  ]);
  assert.equal(exam.status, "present");
  assert.equal(exam.questions.length, 35);
  assert.ok(exam.questions[34].text.includes("编程题35"));
  assert.ok(exam.questions.every((q) => q.sourceIds.includes("s1")));
  assert.ok(!exam.questions.some((q) => q.text.includes("自我介绍")));
});

test("no evidence is unknown; negative and conflicting records retain scope and sources", () => {
  assert.equal(
    extractWrittenExam([{ sourceId: "s1", text: "面试问了Python。" }]).status,
    "unknown",
  );
  assert.equal(
    extractWrittenExam([{ sourceId: "s1", text: "这一场没有笔试，只有面试。" }])
      .status,
    "not_reported_for_session",
  );
  const result = extractWrittenExam([
    { sourceId: "s1", text: "这场没有笔试" },
    { sourceId: "s2", text: "笔试：\n1. 求导数" },
  ]);
  assert.equal(result.status, "conflicting");
  assert.equal(result.questions.length, 1);
  assert.equal(result.evidence.length, 2);
  assert.equal(
    extractWrittenExam([{ sourceId: "s1", text: "不知道有没有笔试，求面经" }])
      .status,
    "unknown",
  );
});

test("only identical recalled questions merge and retain each source; incomplete recall is marked", () => {
  const result = extractWrittenExam([
    {
      sourceId: "s1",
      text: "笔试：\n1. 求导数\n2. 计算网格路径数，记不清条件",
    },
    { sourceId: "s2", text: "笔试：\n1. 求导数\n2. 含障碍网格路径数" },
  ]);
  assert.equal(result.questions.length, 3);
  assert.deepEqual(result.questions[0].sourceIds, ["s1", "s2"]);
  assert.equal(result.questions[1].completeness, "partial");
});

test("programme summaries separate written questions and exports retain all of them", () => {
  const input = {
    ...p,
    questions: [
      ...p.questions!,
      ...Array.from({ length: 30 }, (_, i) => ({
        id: "w" + i,
        zh: "笔试题" + i,
        en: "Written question " + i,
        theme: "笔试",
        intent: "算法",
        sourceIds: ["s1"],
      })),
    ],
  };
  const report = makeProgrammeSummary(input, 1);
  assert.equal(report.summaryQuestions?.length, 1);
  assert.equal(report.writtenExam?.questions.length, 30);
  const content = strFromU8(unzipSync(reportDocx(report))["word/document.xml"]);
  assert.ok(content.includes("笔试情况与题目"));
  assert.ok(content.includes("笔试题29"));
  const personalized = attachWrittenExam(makeSampleReport(p), input);
  assert.equal(personalized.writtenExam?.questions.length, 30);
  assert.ok(
    strFromU8(
      unzipSync(reportDocx(personalized))["word/document.xml"],
    ).includes("笔试题29"),
  );
});

test("explicit written snapshot cannot cite a missing source", () => {
  const exam = extractWrittenExam([
    { sourceId: "bad", text: "笔试：\n1. 求导数" },
  ]);
  assert.throws(
    () => programmeWrittenExam({ ...p, writtenExam: exam }),
    /来源/,
  );
});

test("written context continues across images and retains image locations in Word", () => {
  const exam = extractWrittenExam([
    { sourceId: "s1", imageIndex: 1, text: "笔试：\n1. 求导数" },
    {
      sourceId: "s1",
      imageIndex: 2,
      text: "2. 求最长路径\n面试：\n3. 自我介绍",
    },
  ]);
  assert.equal(exam.questions.length, 2);
  assert.deepEqual(exam.questions[1].locations, [
    { sourceId: "s1", imageIndex: 2 },
  ]);
  const report = makeProgrammeSummary({ ...p, writtenExam: exam }, 1);
  const xml = strFromU8(unzipSync(reportDocx(report))["word/document.xml"]);
  assert.ok(xml.includes("图片2"));
  assert.ok(xml.includes("求最长路径"));
  assert.equal(
    extractWrittenExam([{ sourceId: "s1", text: "没找到笔试题记录" }]).status,
    "unknown",
  );
});

test("multiline code and conditions remain attached to their numbered written question", () => {
  const result = extractWrittenExam([
    {
      sourceId: "s1",
      text: "笔试：\n1. 判断下面代码的输出\nfor i in range(3):\n    print(i)\n2. 求数组最大值\n数组非空，元素为整数\n面试：自我介绍",
    },
  ]);
  assert.equal(result.questions.length, 2);
  assert.ok(result.questions[0].text.includes("print(i)"));
  assert.ok(result.questions[1].text.includes("数组非空"));
});
