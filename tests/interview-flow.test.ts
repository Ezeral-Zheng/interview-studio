/* eslint-disable @typescript-eslint/no-explicit-any -- Exercise untrusted report payloads and legacy persisted records. */
import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { extractText } from "unpdf";
import { checkReport } from "../lib/core";
import { makeSampleReport, sampleMaterials } from "../lib/sample";
import { seedProgrammes } from "../lib/seed";
import { reportDocx } from "../lib/report-docx";
import { setup, call } from "./harness";
import { handleApi } from "../lib/api";
import { generateReport, auditReport } from "../lib/model";
import { Store } from "../lib/store";

const fixture = () => {
  const materials = sampleMaterials("afa");
  return {
    materials,
    report: makeSampleReport(seedProgrammes[0], materials) as any,
  };
};
const flow = (sourceId: string) => ({
  overview: "历史记录为小组交流；本次语言、时长和人数未确认。",
  steps: [
    {
      title: "个人经历交流",
      description: "历史场次曾询问个人经历，本次顺序未确认。",
      preparation: "熟悉本人项目贡献。",
      basis: "history",
      sourceIds: [sourceId],
      materialIds: [],
    },
  ],
  variations: ["不同场次可能省略自我介绍，请以邀请为准。"],
});
test("new report publication requires a separate interview flow", () => {
  const { report, materials } = fixture();
  delete report.interviewFlow;
  assert.ok(checkReport(report, "afa", materials).some((c) => !c.passed));
});
test("generation rejects newly returned reports without flow and asks the model to separate evidence", async () => {
  const { env } = setup();
  env.DEEPSEEK_API_KEY = "fake-flow-test";
  const { report, materials } = fixture();
  delete report.interviewFlow;
  const original = globalThis.fetch;
  let prompt = "";
  globalThis.fetch = async (_url, init) => {
    prompt = JSON.parse(String(init?.body)).messages[0].content;
    return Response.json({
      choices: [
        { message: { content: JSON.stringify(report) }, finish_reason: "stop" },
      ],
      usage: { total_tokens: 1 },
    });
  };
  try {
    await assert.rejects(
      generateReport(new Store(env), seedProgrammes[0], materials, 1),
      /面试流程|interviewFlow/,
    );
    assert.ok(prompt.includes("interviewFlow"));
    assert.ok(
      prompt.includes("invitation") &&
        prompt.includes("history") &&
        prompt.includes("unknown"),
    );
  } finally {
    globalThis.fetch = original;
  }
});
test("audit checks flow grounding while retaining its audit-only response contract", async () => {
  const { env } = setup();
  env.DEEPSEEK_API_KEY = "fake-flow-audit";
  const { report, materials } = fixture();
  let prompt = "";
  const fetcher: typeof fetch = async (_url, init) => {
    prompt = JSON.parse(String(init?.body)).messages[0].content;
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              passed: true,
              issues: [],
              needsInput: "",
            }),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 1 },
    });
  };
  await auditReport(
    new Store(env),
    report,
    seedProgrammes[0],
    materials,
    fetcher,
  );
  assert.ok(prompt.includes("核查报告的 interviewFlow"));
  assert.equal(
    prompt.includes("必须包含独立面试流程情况 interviewFlow"),
    false,
  );
});
test("flow evidence accepts existing historical sources and actual invitation materials only", () => {
  const { report, materials } = fixture();
  report.interviewFlow = flow(report.sources[0].id);
  const passed = () =>
    checkReport(report, "afa", materials).find((c) => c.name === "面试流程依据")
      ?.passed;
  assert.equal(passed(), true);
  report.interviewFlow.steps[0].sourceIds = ["foreign-source"];
  assert.equal(passed(), false);
  report.interviewFlow.steps[0].basis = "invitation";
  report.interviewFlow.steps[0].sourceIds = [];
  report.interviewFlow.steps[0].materialIds = [materials[0].id];
  assert.equal(passed(), false);
  materials.push({
    ...materials[0],
    id: "actual-invitation",
    kind: "invitation",
    text: "Invitation confirms individual interview.",
  });
  report.interviewFlow.steps[0].materialIds = ["actual-invitation"];
  assert.equal(passed(), true);
});
test("empty or malformed flow cannot publish while explicit unknown arrangements can", () => {
  const { report, materials } = fixture();
  assert.ok(report.interviewFlow?.steps?.length);
  assert.equal(
    checkReport(report, "afa", materials).every((c) => c.passed),
    true,
  );
  for (const invalid of [
    null,
    { overview: " ", steps: [], variations: [] },
    {
      ...flow(report.sources[0].id),
      steps: [{ ...flow(report.sources[0].id).steps[0], basis: "official" }],
    },
  ]) {
    report.interviewFlow = invalid;
    assert.ok(checkReport(report, "afa", materials).some((c) => !c.passed));
  }
});
test("Word includes flow before other sections and keeps citations and provenance", () => {
  const { report } = fixture();
  report.interviewFlow = flow(report.sources[0].id);
  const zip = unzipSync(reportDocx(report));
  const xml = strFromU8(zip["word/document.xml"]);
  assert.ok(xml.includes("面试流程情况"));
  assert.ok(xml.indexOf("面试流程情况") < xml.indexOf("项目面经概览"));
  assert.ok(xml.includes("历史面经"));
  assert.ok(xml.includes("熟悉本人项目贡献"));
  assert.ok(xml.includes(report.sources[0].url));
});
test("legacy Word and print exports disclose absent flow without inventing arrangements", async () => {
  const { env, sql } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const order = (
    await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: id,
    })
  ).body.order;
  const report = order.report;
  delete report.interviewFlow;
  sql
    .prepare("UPDATE reports SET data=? WHERE id=?")
    .run(JSON.stringify(report), report.id);
  const word = strFromU8(unzipSync(reportDocx(report))["word/document.xml"]);
  assert.ok(word.includes("旧版报告尚未包含独立流程说明"));
  const printed = await handleApi(
    new Request(
      `https://test.local/api/orders/${id}/export?version=${report.version}`,
    ),
    env,
    { userId: "u1", email: "student@test.local", displayName: "Student" },
  );
  assert.equal(printed.status, 200);
  const { text } = await extractText(
    new Uint8Array(await printed.arrayBuffer()),
    { mergePages: true },
  );
  assert.ok(text.includes("面试流程"));
  assert.ok(text.includes("旧版报告尚未包含独立流程说明"));
});
