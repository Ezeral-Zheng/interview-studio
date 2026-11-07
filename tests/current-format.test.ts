import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { setup } from "./harness";
import { Store } from "../lib/store";
import { generateReport, providerKey } from "../lib/model";
import { makeProgrammeSummary } from "../lib/programme-summary";
import {
  assertDeliveryKnowledge,
  documentFilename,
  questionGroups,
  checkCurrentReport,
  knowledgeQuestions,
} from "../lib/document-format";
import { currentReportHtml } from "../lib/report-print";
import { reportDocx } from "../lib/report-docx";
import { curateKnowledge } from "../lib/knowledge-curation";
import type { Programme, Material } from "../lib/types";
async function current() {
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  return { store, sql, env, p: await store.programme("afa") };
}
test("current AFA upgrades only untouched bootstrap to 83 sourced questions and a one-page flow", async () => {
  const { p, store } = await current();
  assert.equal(p.questions?.length, 83);
  assert.equal(p.writtenExam?.status, "absent");
  assertDeliveryKnowledge(p);
  const r = makeProgrammeSummary(p, 1);
  assert.equal(questionGroups(r).length, 9);
  assert.equal(documentFilename(r), "PolyUAFA面试总结.pdf");
  assert.equal(r.summaryQuestions?.length, 83);
  await store.init();
  assert.equal((await store.programme("afa")).version, 2);
});
test("current summaries omit backend notes and export cover, linked contents, flow and every question", async () => {
  const { p } = await current();
  const r = makeProgrammeSummary(p, 1),
    html = currentReportHtml(r),
    doc = strFromU8(unzipSync(reportDocx(r))["word/document.xml"]);
  for (const q of p.questions!) {
    assert.ok(html.includes(q.zh));
    assert.ok(doc.includes(q.zh));
  }
  assert.ok(html.includes("__reportReady"));
  assert.ok(doc.indexOf("目录") < doc.indexOf('w:name="interview_flow"'));
  assert.ok(
    doc.indexOf('w:name="interview_flow"') < doc.indexOf('w:name="category_0"'),
  );
  for (const text of ["待核实与限制", "个人事实依据", "来源编号", "准备总览"]) {
    assert.ok(!doc.includes(text));
    assert.ok(!html.includes(text));
  }
  assert.ok(!doc.includes("笔试题目"));
  assert.equal(documentFilename(r, "docx"), "PolyUAFA面试总结.docx");
});
test("binary written status and a short supported flow are required without guessing absence", async () => {
  const { p } = await current();
  for (const status of [
    "unknown",
    "conflicting",
    "not_reported_for_session",
  ] as const) {
    assert.throws(() =>
      assertDeliveryKnowledge({
        ...p,
        writtenExam: { status, evidence: [], questions: [] },
      }),
    );
  }
  assert.throws(() =>
    assertDeliveryKnowledge({
      ...p,
      writtenExam: { status: "absent", evidence: [], questions: [] },
    }),
  );
  const long = structuredClone(p);
  long.interviewFlow!.overview = "流程".repeat(2000);
  assert.throws(() => assertDeliveryKnowledge(long), /一页/);
});
test("all 83 questions receive answers across isolated bounded batches with independent accounting", async () => {
  const { store, p, env } = await current();
  env.DEEPSEEK_API_KEY = "fake-test";
  const materials: Material[] = [
    {
      id: "cv",
      kind: "cv",
      name: "cv.txt",
      type: "text/plain",
      size: 50,
      parsed: true,
      createdAt: new Date().toISOString(),
      text: "我学习财务管理。",
    },
  ];
  let calls = 0,
    active = 0,
    maxActive = 0,
    starts = 0,
    records = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    calls++;
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 3));
    const payload = JSON.parse(String(init?.body)),
      input = JSON.parse(payload.messages[1].content);
    assert.equal(payload.thinking.type, "disabled");
    active--;
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              facts: [
                {
                  id: `b${input.index}-f`,
                  materialId: "cv",
                  quote: materials[0].text,
                },
              ],
              answers: input.questions.map(
                (q: { id: string; zh: string; en: string; title: string }) => ({
                  knowledgeQuestionId: q.id,
                  zh: q.zh,
                  en: q.en,
                  title: q.title,
                  answerMode: "personal",
                  english: "I study financial management.",
                  chinese: "我学习财务管理。",
                  evidence: [`b${input.index}-f`],
                }),
              ),
            }),
          },
        },
      ],
      usage: { total_tokens: 100 },
    });
  };
  const result = await generateReport(
    store,
    p,
    materials,
    1,
    "",
    undefined,
    undefined,
    {
      fetcher,
      accountingFactory: () => {
        let started = false;
        return {
          start: async () => {
            starts++;
            started = true;
          },
          record: async (n) => {
            assert.ok(started);
            assert.equal(n, 100);
            records++;
          },
        };
      },
    },
  );
  assert.equal(calls, 11);
  assert.equal(starts, 11);
  assert.equal(records, 11);
  assert.ok(maxActive <= 3 && maxActive > 1);
  assert.equal(result.report.core.length, 83);
  assert.equal(result.tokens, 1100);
  assert.ok(
    checkCurrentReport(
      result.report,
      p.id,
      materials,
      knowledgeQuestions(p),
    ).every((c) => c.passed),
  );
  const missing = structuredClone(result.report);
  missing.core.pop();
  assert.ok(
    checkCurrentReport(missing, p.id, materials, knowledgeQuestions(p)).some(
      (c) => !c.passed,
    ),
  );
});
test("missing DeepSeek credentials fail before any paid provider call", async () => {
  const { store } = await current();
  await assert.rejects(() => providerKey(store), /DeepSeek/);
});
test("dynamic curation excludes advertising and rejects invented literal evidence", async () => {
  const { store, env, p } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  const source = {
    id: "s1",
    title: "学生亲历",
    url: "https://www.xiaohongshu.com/explore/1234567890abcdef12345678",
    excerpt: "面试英文自我介绍，无笔试。",
    content: "面试英文自我介绍，无笔试。",
    type: "自述",
  };
  const target: Programme = {
    ...p,
    formatVersion: undefined,
    sources: [source, { ...source, id: "ad", title: "售卖面经" }],
    questions: [],
    writtenExam: undefined,
  };
  const body = {
    sourceIds: ["s1"],
    questions: [
      {
        zh: "请自我介绍。",
        en: "Introduce yourself.",
        title: "自我介绍",
        theme: "个人交流",
        evidence: [{ sourceId: "s1", quote: "自我介绍" }],
      },
    ],
    interviewFlow: {
      overview: "常见英文面试。",
      steps: [
        {
          title: "自我介绍",
          description: "以英语进行自我介绍。",
          evidence: [{ sourceId: "s1", quote: "英文自我介绍" }],
        },
      ],
      variations: [],
    },
  };
  const fetcher: typeof fetch = async () =>
    Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(body) } },
      ],
    });
  const result = await curateKnowledge(store, target, fetcher);
  assert.equal(result.sources?.length, 1);
  assert.equal(result.questions?.[0].theme, "个人交流");
  assert.equal(result.writtenExam?.status, "absent");
  body.questions[0].evidence[0].quote = "并不存在的原文";
  await assert.rejects(() => curateKnowledge(store, target, fetcher), /证据/);
});

test("current written questions form a complete final part without entering the oral categories", async () => {
  const { p } = await current();
  p.writtenExam = {
    status: "present",
    evidence: [
      { sourceId: p.sources![0].id, quote: "有笔试", finding: "present" },
    ],
    questions: [
      {
        id: "written-a",
        text: "计算现金流现值。",
        sourceIds: [p.sources![0].id],
        completeness: "recall",
      },
      {
        id: "written-b",
        text: "实现一个去重函数。",
        sourceIds: [p.sources![0].id],
        completeness: "recall",
      },
    ],
  };
  assertDeliveryKnowledge(p);
  const r = makeProgrammeSummary(p, 1),
    groups = questionGroups(r);
  assert.equal(r.summaryQuestions!.length, 83);
  assert.equal(knowledgeQuestions(p).length, 85);
  assert.equal(groups.at(-1)!.phase, "written");
  assert.equal(groups.at(-1)!.questions.length, 2);
  assert.ok(currentReportHtml(r).includes("实现一个去重函数。"));
});

test("a failed batch stops new work and waits for in-flight accounting", async () => {
  const { store, p, env } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  let calls = 0,
    records = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    calls++;
    await new Promise((r) => setTimeout(r, input.index === 0 ? 1 : 20));
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify(
              input.index === 0
                ? { needsInput: "需要补充背景" }
                : {
                    facts: [],
                    answers: input.questions.map(
                      (q: {
                        id: string;
                        zh: string;
                        en: string;
                        title: string;
                      }) => ({
                        knowledgeQuestionId: q.id,
                        zh: q.zh,
                        en: q.en,
                        title: q.title,
                        answerMode: "knowledge",
                        english: "Answer.",
                        chinese: "回答。",
                        evidence: [],
                      }),
                    ),
                  },
            ),
          },
        },
      ],
      usage: { total_tokens: 10 },
    });
  };
  await assert.rejects(
    () =>
      generateReport(store, p, [], 1, "", undefined, undefined, {
        fetcher,
        accountingFactory: () => ({
          start: async () => {},
          record: async () => {
            records++;
          },
        }),
      }),
    /补充背景/,
  );
  assert.equal(calls, 3);
  assert.equal(records, 3);
});
