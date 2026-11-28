import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness";
import { Store } from "../lib/store";
import { auditReport } from "../lib/model";
import { makeSampleReport, sampleMaterials } from "../lib/sample";
import { ApiError } from "../lib/core";
import { calculationReferences } from "../lib/answer-checks";

async function fixture() {
  const f = setup();
  f.env.REPORT_FORMAT_VERSION = "4";
  f.env.DEEPSEEK_API_KEY = "fake-audit";
  const store = new Store(f.env);
  await store.init();
  const programme = await store.programme("afa");
  const report = makeSampleReport(programme, sampleMaterials("afa"));
  report.formatVersion = 4;
  report.core = programme.questions!.slice(0, 9).map((q) => ({
    ...report.core[0],
    id: q.id,
    knowledgeQuestionId: q.id,
    zh: q.zh,
    en: q.en,
    sourceIds: q.sourceIds,
    evidence: [],
    answerMode: "knowledge",
    english: "A complete explanation.",
    chinese: "完整解释。",
    points: [],
  }));
  report.facts = [];
  return { ...f, store, programme, report };
}
const response = (passed = true, issues: string[] = []) =>
  Response.json({
    choices: [
      {
        finish_reason: "tool_calls",
        message: {
          content: null,
          tool_calls: [
            {
              function: {
                name: "submit_report_audit",
                arguments: JSON.stringify({ passed, issues, needsInput: "" }),
              },
            },
          ],
        },
      },
    ],
    usage: { total_tokens: 100 },
  });

test("audit batches cache stable content, ignore report timestamps, and recheck only changed input", async () => {
  const { store, programme, report } = await fixture();
  let calls = 0,
    starts = 0,
    records = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    calls++;
    const payload = JSON.parse(String(init?.body)),
      input = JSON.parse(payload.messages[1].content);
    assert.equal(payload.tools[0].function.strict, true);
    assert.ok(input.report.core.length <= 8);
    assert.equal(input.context.purpose, "pre-interview rehearsal");
    assert.equal(input.context.invitationProvided, false);
    return response();
  };
  const options = {
    checkpointPrefix: "report-generation/order/1",
    accountingFactory: () => ({
      start: async () => {
        starts++;
      },
      record: async () => {
        records++;
      },
    }),
  };
  const first = await auditReport(
    store,
    report,
    programme,
    [],
    fetcher,
    undefined,
    undefined,
    options,
  );
  assert.equal(first.tokens, 200);
  assert.equal(calls, 2);
  await auditReport(
    store,
    { ...report, id: "another-report-id", createdAt: new Date().toISOString() },
    programme,
    [],
    fetcher,
    undefined,
    undefined,
    options,
  );
  assert.equal(calls, 2);
  const changed = structuredClone(report);
  changed.core[8].english = "Changed explanation.";
  const retry = await auditReport(
    store,
    changed,
    programme,
    [],
    fetcher,
    undefined,
    undefined,
    options,
  );
  assert.equal(retry.tokens, 100);
  assert.equal(calls, 3);
  assert.equal(starts, 3);
  assert.equal(records, 3);
});

test("a preliminary false mathematical finding is independently adjudicated and cached", async () => {
  const { store, programme, report } = await fixture();
  report.core = report.core.slice(0, 1);
  report.core[0].english = "Integral (x+2)^3/(1+x^2) has remainder 11x+2.";
  let calls = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    calls++;
    const input = JSON.parse(
      JSON.parse(String(init?.body)).messages[1].content,
    );
    if (!input.preliminaryAudit)
      return response(false, [report.core[0].id + ": replace 11x with 12x"]);
    assert.match(input.calculationReferences[0].statement, /11\/2/);
    return response();
  };
  const options = { checkpointPrefix: "report-generation/order/1" };
  assert.equal(
    (
      await auditReport(
        store,
        report,
        programme,
        [],
        fetcher,
        undefined,
        undefined,
        options,
      )
    ).passed,
    true,
  );
  assert.equal(calls, 2);
  await auditReport(
    store,
    report,
    programme,
    [],
    fetcher,
    undefined,
    undefined,
    options,
  );
  assert.equal(calls, 2);
});

test("adjudication preserves confirmed unsupported personal claims", async () => {
  const { store, programme, report } = await fixture();
  report.core = report.core.slice(0, 1);
  let calls = 0;
  const audit = await auditReport(store, report, programme, [], async () => {
    calls++;
    return response(false, [report.core[0].id + ": invented exam attendance"]);
  });
  assert.equal(audit.passed, false);
  assert.match(audit.detail, /invented exam/);
  assert.equal(calls, 2);
});

test("obsolete adjudications are rechecked and cannot become initial passes", async () => {
  for (const hasPreliminary of [true, false]) {
    const { store, programme, report, objects } = await fixture();
    report.core = report.core.slice(0, 1);
    const options = { checkpointPrefix: "report-generation/order/1" };
    await auditReport(
      store,
      report,
      programme,
      [],
      async () => response(),
      undefined,
      undefined,
      options,
    );
    const key = [...objects.keys()].find((key) =>
      key.endsWith(".result.json"),
    )!;
    objects.set(
      key,
      new TextEncoder().encode(
        JSON.stringify({
          passed: true,
          issues: [],
          needsInput: "",
          adjudicated: true,
          adjudicationPolicy: "obsolete-policy",
          ...(hasPreliminary
            ? {
                preliminaryAudit: {
                  passed: false,
                  issues: [report.core[0].id + ": invented attendance"],
                  needsInput: "",
                },
              }
            : {}),
        }),
      ),
    );
    let calls = 0;
    const result = await auditReport(
      store,
      report,
      programme,
      [],
      async () => {
        calls++;
        return response(false, [report.core[0].id + ": invented attendance"]);
      },
      undefined,
      undefined,
      options,
    );
    assert.equal(result.passed, false);
    assert.equal(calls, hasPreliminary ? 1 : 2);
    assert.equal(
      JSON.parse(new TextDecoder().decode(objects.get(key))).adjudicationPolicy,
      "independent-v1",
    );
  }
});

test("a matching dice expression gets an identity to compare rather than approval", async () => {
  const { report } = await fixture();
  const question = {
    ...report.core[0],
    zh: "骰子",
    english: "f(i,s)=f(i,s-1)+f(i-1,s-1)+f(i-1,s-m-1)",
    chinese: "",
  };
  const [reference] = calculationReferences([question]);
  assert.match(
    reference.statement,
    /f\(i,s\)=f\(i,s-1\)\+f\(i-1,s-1\)-f\(i-1,s-m-1\)/,
  );
  assert.match(reference.statement, /does not certify/);
  assert.doesNotMatch(reference.statement, /stated.*is correct/);
});

test("cancellation during audit persistence removes the late response but records its usage", async () => {
  const { store, programme, report, objects } = await fixture();
  report.core = report.core.slice(0, 1);
  let fences = 0,
    recorded = 0;
  await assert.rejects(
    auditReport(
      store,
      report,
      programme,
      [],
      async () => response(),
      async () => {
        recorded++;
      },
      undefined,
      {
        checkpointPrefix: "report-generation/order/1",
        fence: async () => {
          if (++fences === 2)
            throw new ApiError(409, "PROCESS_STOPPED", "Stopped");
        },
      },
    ),
    { code: "PROCESS_STOPPED" },
  );
  assert.equal(recorded, 1);
  assert.equal(
    [...objects.keys()].filter((key) => key.startsWith("report-generation/"))
      .length,
    0,
  );
});
