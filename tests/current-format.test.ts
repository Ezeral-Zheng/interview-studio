import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { setup } from "./harness";
import { Store } from "../lib/store";
import { checkReport } from "../lib/core";
import { generateReport, providerKey } from "../lib/model";
import { makeProgrammeSummary } from "../lib/programme-summary";
import {
  assertDeliveryKnowledge,
  documentFilename,
  questionGroups,
  checkCurrentReport,
  knowledgeQuestions,
} from "../lib/document-format";
import { reportDocx } from "../lib/report-docx";
import { curateKnowledge } from "../lib/knowledge-curation";
import type { Programme, Material } from "../lib/types";
async function current() {
  const { env, sql, objects } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  return { store, sql, env, objects, p: await store.programme("afa") };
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
    doc = strFromU8(unzipSync(reportDocx(r))["word/document.xml"]);
  for (const q of p.questions!) {
    assert.ok(doc.includes(q.zh));
  }
  assert.ok(doc.indexOf("目录") < doc.indexOf('w:name="interview_flow"'));
  assert.ok(
    doc.indexOf('w:name="interview_flow"') < doc.indexOf('w:name="category_0"'),
  );
  for (const text of ["待核实与限制", "个人事实依据", "来源编号", "准备总览"]) {
    assert.ok(!doc.includes(text));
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

test("current written questions form a complete first part without entering the oral categories", async () => {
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
  assert.equal(groups[0].phase, "written");
  assert.equal(groups[0].questions.length, 2);
  assert.ok(
    strFromU8(unzipSync(reportDocx(r))["word/document.xml"]).includes(
      "实现一个去重函数。",
    ),
  );
});

test("summary snapshots preserve separate written categories without duplicating questions", async () => {
  const { p } = await current();
  const refs = [p.sources![0].id];
  p.questions!.push(
    {
      id: "choice",
      title: "排序复杂度",
      zh: "插入排序最坏时间复杂度是多少？",
      en: "What is the worst-case time complexity of insertion sort?",
      theme: "选择题",
      mode: "written",
      sourceIds: refs,
      intent: "分析复杂度",
    },
    {
      id: "code",
      title: "整数转换",
      zh: "将整数转换为罗马数字。",
      en: "Convert an integer to Roman numerals.",
      theme: "编程与算法",
      mode: "written",
      sourceIds: refs,
      intent: "实现转换",
    },
  );
  p.writtenExam = {
    status: "present",
    evidence: [{ sourceId: refs[0], quote: "有笔试", finding: "present" }],
    questions: p
      .questions!.filter((q) => q.mode === "written")
      .map((q) => ({
        id: q.id,
        text: q.zh,
        sourceIds: refs,
        completeness: "recall",
      })),
  };
  const groups = questionGroups(makeProgrammeSummary(p, 1)).filter(
    (g) => g.phase === "written",
  );
  assert.deepEqual(
    groups.map((g) => g.title),
    ["选择题", "编程与算法"],
  );
  assert.equal(groups.flatMap((g) => g.questions).length, 2);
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

test("invalid generated fields retain a private response and retries reuse completed batches", async () => {
  const { store, p, env, objects } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  p.questions = p.questions!.slice(0, 16);
  const requests: number[] = [];
  let invalid = true;
  let starts = 0;
  const prefix = "report-generation/test-order/1";
  const fetcher: typeof fetch = async (_url, init) => {
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    requests.push(input.index);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              facts: [],
              answers: input.questions.map(
                (q: { id: string; zh: string; en: string; title: string }) => ({
                  knowledgeQuestionId: q.id,
                  zh: q.zh,
                  en: q.en,
                  title: q.title,
                  answerMode: "knowledge",
                  english: "Answer.",
                  chinese: "回答。",
                  evidence: invalid && input.index === 1 ? null : [],
                }),
              ),
            }),
          },
        },
      ],
      usage: { total_tokens: 10 },
    });
  };
  const options = {
    fetcher,
    concurrency: 1,
    checkpointPrefix: prefix,
    accountingFactory: () => ({
      start: async () => {
        starts++;
      },
      record: async () => {},
    }),
  };
  await assert.rejects(
    generateReport(store, p, [], 1, "", undefined, undefined, options),
    /第2批逐题回答字段无效：answers\.0\.evidence/,
  );
  assert.deepEqual(requests, [0, 1]);
  const rawResponses = [...objects.keys()].filter(
    (key) => key.startsWith(prefix) && key.includes(".response-"),
  );
  assert.equal(rawResponses.length, 2);
  assert.ok(
    rawResponses.some((key) => {
      const envelope = JSON.parse(
        JSON.parse(new TextDecoder().decode(objects.get(key))).responseText,
      );
      return (
        JSON.parse(envelope.choices[0].message.content).answers[0].evidence ===
        null
      );
    }),
  );
  invalid = false;
  const recovered = await generateReport(
    store,
    p,
    [],
    1,
    "",
    undefined,
    undefined,
    options,
  );
  assert.deepEqual(requests, [0, 1, 1]);
  assert.equal(starts, 3); // Cached batch does not reserve another provider call.
  assert.equal(recovered.report.core.length, 16);
  assert.equal(recovered.tokens, 10);
  await generateReport(store, p, [], 1, "", undefined, undefined, options);
  assert.deepEqual(requests, [0, 1, 1]);
  await generateReport(
    store,
    p,
    [],
    1,
    "Repair only the flagged question",
    undefined,
    undefined,
    { ...options, repairQuestionIds: [p.questions![0].id] },
  );
  assert.deepEqual(requests, [0, 1, 1, 0]);
  // A change to student materials changes the hash, so old answers cannot be reused.
  await generateReport(
    store,
    p,
    [{ id: "m1", kind: "extra", text: "Changed material" } as Material],
    1,
    "",
    undefined,
    undefined,
    options,
  );
  assert.deepEqual(requests, [0, 1, 1, 0, 0, 1]);
  await env.BUCKET.put(
    "report-generation/another-order/1/keep",
    "other private data",
  );
  const { deleteMaterialObjects } = await import("../lib/baidu-parser");
  await deleteMaterialObjects(env, "private/test-user/test-order/material-id");
  assert.ok(![...objects.keys()].some((key) => key.startsWith(prefix)));
  assert.ok(objects.has("report-generation/another-order/1/keep"));
});

test("raw model responses survive malformed outer JSON and accounting failures", async () => {
  for (const scenario of ["malformed", "accounting"] as const) {
    const { store, p, env, objects } = await current();
    env.DEEPSEEK_API_KEY = "fake";
    p.questions = p.questions!.slice(0, 1);
    const body =
      scenario === "malformed"
        ? "invalid provider JSON"
        : JSON.stringify({ usage: { total_tokens: 10 } });
    await assert.rejects(
      generateReport(store, p, [], 1, "", undefined, undefined, {
        checkpointPrefix: `report-generation/${scenario}/1`,
        fetcher: async () => new Response(body),
        accountingFactory: () => ({
          start: async () => {},
          record: async () => {
            if (scenario === "accounting") throw Error("Accounting failed");
          },
        }),
      }),
      scenario === "malformed" ? /JSON无效/ : /Accounting failed/,
    );
    const raw = [...objects.keys()].find((key) => key.includes(".response-"));
    assert.ok(raw);
    assert.equal(
      JSON.parse(new TextDecoder().decode(objects.get(raw))).responseText,
      body,
    );
  }
});

test("semantic audit rejection invalidates completed answers before an explicit retry", async () => {
  const { store, p, env, objects } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  env.BACKGROUND_PROCESSING = "true";
  p.questions = p.questions!.slice(0, 1);
  await store.programmeSave(p);
  const { call } = await import("./harness");
  const { processOrder } = await import("../lib/process");
  const id = (await call(env, "/orders", "POST", { programmeId: p.id })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: id,
  });
  await store.run(
    "UPDATE orders SET data=json_set(data,'$.fictional',json('false')) WHERE id=?",
    id,
  );
  await store.run(
    "UPDATE materials SET parsed_text=?,data=json_set(data,'$.review.status','confirmed') WHERE order_id=?",
    "Verified student facts for audit test.",
    id,
  );
  const originalFetch = globalThis.fetch;
  let generationCalls = 0,
    auditCalls = 0;
  globalThis.fetch = async (_url, init) => {
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    if (!input.questions) {
      auditCalls++;
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                passed: false,
                issues: ["Unsupported claim"],
                needsInput: "",
              }),
            },
          },
        ],
        usage: { total_tokens: 10 },
      });
    }
    generationCalls++;
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              facts: [],
              answers: input.questions.map(
                (q: { id: string; zh: string; en: string; title: string }) => ({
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
            }),
          },
        },
      ],
      usage: { total_tokens: 10 },
    });
  };
  try {
    await processOrder(store, id);
    assert.equal(
      (await store.order(id)).job?.errorCode,
      "QUALITY_CHECK_FAILED",
    );
    assert.equal(generationCalls, 2);
    assert.equal(auditCalls, 2);
    assert.equal(
      [...objects.keys()].filter(
        (key) =>
          key.startsWith(`report-generation/${id}/`) &&
          key.endsWith(".complete.json"),
      ).length,
      0,
    );
    await processOrder(store, id);
    assert.equal(generationCalls, 4);
    assert.equal(auditCalls, 2); // Identical known-bad content reuses its rejection, not another paid audit.
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("answer aliases recover real responses while original question text stays canonical", async () => {
  const { store, p, env } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  p.questions = p.questions!.slice(0, 2);
  const fetcher: typeof fetch = async (_url, init) => {
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              facts: [],
              answers: input.questions.map((q: { id: string }, i: number) => ({
                knowledgeQuestionId: q.id,
                title: "Model rewrote the title",
                answerMode: "knowledge",
                evidence: [],
                zh: "这是已生成的完整中文回答。",
                en: "This is the complete generated English answer.",
                ...(i === 1
                  ? {
                      chinese: "这是已生成的完整中文回答。",
                      english: "This is the complete generated English answer.",
                    }
                  : {}),
              })),
            }),
          },
        },
      ],
      usage: { total_tokens: 10 },
    });
  };
  const result = await generateReport(
    store,
    p,
    [],
    1,
    "",
    undefined,
    undefined,
    { fetcher },
  );
  for (let i = 0; i < 2; i++) {
    assert.equal(result.report.core[i].zh, p.questions[i].zh);
    assert.equal(result.report.core[i].en, p.questions[i].en);
    assert.equal(result.report.core[i].title, p.questions[i].title);
    assert.equal(result.report.core[i].chinese, "这是已生成的完整中文回答。");
    assert.equal(
      result.report.core[i].english,
      "This is the complete generated English answer.",
    );
  }
  const untitled = {
    ...p,
    questions: p.questions!.map((q) => ({ ...q, title: undefined })),
  };
  const withTitles = await generateReport(
    store,
    untitled,
    [],
    1,
    "",
    undefined,
    undefined,
    { fetcher },
  );
  assert.equal(
    withTitles.report.core[0].title,
    p.questions![0].zh.slice(0, 18),
  );
  const questionOnly: typeof fetch = async (_url, init) => {
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              facts: [],
              answers: input.questions.map(
                (q: { id: string; zh: string; en: string; title: string }) => ({
                  knowledgeQuestionId: q.id,
                  zh: q.zh + "？ ",
                  en: q.en + " ? ",
                  title: q.title,
                  answerMode: "knowledge",
                  evidence: [],
                }),
              ),
            }),
          },
        },
      ],
      usage: { total_tokens: 10 },
    });
  };
  await assert.rejects(
    generateReport(store, p, [], 1, "", undefined, undefined, {
      fetcher: questionOnly,
    }),
    /english/,
  );
});

test("strict answer submission uses required schemas and only server-owned student quotes", async () => {
  const { store, p, env } = await current();
  env.DEEPSEEK_API_KEY = "fake";
  p.questions = p.questions!.slice(0, 9);
  const materials = [
    { id: "cv", kind: "cv", text: "I study financial management." } as Material,
  ];
  let unknown = false;
  const fetcher: typeof fetch = async (url, init) => {
    assert.equal(String(url), "https://api.deepseek.com/beta/chat/completions");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.tools[0].function.strict, true);
    assert.equal(body.tool_choice.function.name, "submit_interview_answers");
    const input = JSON.parse(body.messages[1].content);
    const evidence = unknown
      ? ["invented-fact"]
      : [input.availableStudentFacts[0].id];
    const parameters = body.tools[0].function.parameters;
    assert.deepEqual(
      parameters.required.sort(),
      Object.keys(parameters.properties).sort(),
    );
    return Response.json({
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            content: null,
            tool_calls: [
              {
                function: {
                  name: "submit_interview_answers",
                  arguments: JSON.stringify({
                    needsInput: "",
                    invitationFlows: [],
                    answers: input.questions.map((q: { id: string }) => ({
                      knowledgeQuestionId: q.id,
                      answerMode: "personal",
                      english: "I study financial management.\nI study.",
                      chinese: "我学习财务管理。\n我学习。",
                      evidence,
                      points: [],
                    })),
                  }).replace(/\\n/g, "\n"),
                },
              },
            ],
          },
        },
      ],
      usage: { total_tokens: 10 },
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
    { fetcher },
  );
  assert.equal(result.report.facts[0].quote, materials[0].text);
  assert.equal(result.report.facts[0].materialId, "cv");
  assert.equal(result.report.facts.length, 1);
  assert.equal(result.report.core.length, 9);
  assert.ok(result.report.core[0].english.includes("\n"));
  assert.ok(
    checkReport(result.report, p.id, materials, p.questions).every(
      (check) => check.passed,
    ),
  );
  unknown = true;
  await assert.rejects(
    generateReport(store, p, materials, 1, "", undefined, undefined, {
      fetcher,
    }),
    /事实与来源/,
  );
});
