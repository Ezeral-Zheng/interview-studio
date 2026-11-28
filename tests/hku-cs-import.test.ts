import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Programme } from "../lib/types";
import {
  assertDeliveryKnowledge,
  documentFilename,
  knowledgeQuestions,
  questionGroups,
} from "../lib/document-format";
import { makeProgrammeSummary } from "../lib/programme-summary";
import { interviewQuestionCount } from "../lib/programme-availability";
import { reportDocx } from "../lib/report-docx";
import { unzipSync, strFromU8 } from "fflate";
import { setup, call, user } from "./harness";
import { Store } from "../lib/store";
import { handleApi } from "../lib/api";

const p = JSON.parse(
  readFileSync(new URL("../lib/curated-hku-cs.json", import.meta.url), "utf8"),
) as Programme;
test("the cached HKU CS import has supported questions, complete image reads across the shared CS tracks", () => {
  assertDeliveryKnowledge(p);
  assert.ok(interviewQuestionCount(p) >= 21);
  const sourceIds = new Set(p.sources!.map((s) => s.id));
  assert.equal(sourceIds.size, p.sourceCount);
  const ids = new Set(p.questions!.map((q) => q.id));
  assert.equal(ids.size, p.questionCount);
  for (const q of p.questions!) {
    assert.ok(
      q.sourceIds.length > 0 && q.sourceIds.every((id) => sourceIds.has(id)),
    );
    assert.ok(q.support?.length);
    for (const evidence of q.support!) {
      const source = p.sources!.find((s) => s.id === evidence.sourceId)!;
      assert.ok(
        [
          source.content || "",
          ...(source.images || []).map((i) => i.text || ""),
        ].some((text) => text.includes(evidence.quote)),
        q.id,
      );
    }
  }
  assert.ok(
    p.sources!.every(
      (s) =>
        s.images?.every(
          (i) => i.status === "complete" || i.status === "empty",
        ) ?? true,
    ),
  );
  const ledger = JSON.parse(
    readFileSync(
      new URL(
        "../data/knowledge-imports/hku-cs/import-ledger.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.equal(ledger.newPaidRequests, 0);
  for (const id of ["hku-cs-q050", "hku-cs-q052", "hku-cs-q115"])
    assert.ok(ids.has(id));
  assert.equal(ledger.counts.questions, p.questionCount);
  assert.equal(
    p.questions!.some((q) => ["hku-cs-q030"].includes(q.id)),
    false,
  );
});

test("HKU CS written variants retain their original constraints and distinct categories in the summary export", () => {
  const find = (id: string) => p.questions!.find((q) => q.id === id)!;
  assert.match(find("hku-cs-q038").zh, /只包含两种/);
  assert.doesNotMatch(find("hku-cs-q038").zh, /最多/);
  assert.match(find("hku-cs-q091").zh, /点数为 1 至 m/);
  assert.match(find("hku-cs-q117").zh, /4000以内/);
  const r = makeProgrammeSummary(p, 1);
  const groups = questionGroups(r);
  assert.deepEqual(
    groups.filter((g) => g.phase === "written").map((g) => g.title),
    ["选择题", "大题：数学与逻辑", "大题：编程与算法"],
  );
  assert.equal(
    groups.flatMap((g) => g.questions).length,
    knowledgeQuestions(p).length,
  );
  assert.equal(documentFilename(r), "HKUCS面试总结.pdf");
  const document = strFromU8(unzipSync(reportDocx(r))["word/document.xml"]);
  for (const q of p.questions!)
    assert.ok(
      document.includes(
        q.zh
          .split("\n")[0]
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;"),
      ),
      q.id,
    );
  assert.ok(!document.includes("知识库版本"));
});

test("the imported HKU CS library delivers and exports a paid summary without external collection or generation", async () => {
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  await store.programmeSave(structuredClone(p));
  const originalFetch = globalThis.fetch;
  let externalCalls = 0;
  globalThis.fetch = async () => {
    externalCalls++;
    throw new Error("Existing HKU CS knowledge must be reused");
  };
  try {
    const created = await call(env, "/orders", "POST", {
      programmeId: p.id,
      productType: "summary",
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const id = created.body.order.id;
    const paid = await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "hku-cs-existing-summary",
    });
    assert.equal(paid.status, 200, JSON.stringify(paid.body));
    const delivered = (await call(env, `/orders/${id}`)).body.order;
    assert.equal(delivered.status, "delivered");
    assert.equal(delivered.materials.length, 0);
    assert.equal(
      questionGroups(delivered.report).flatMap((g) => g.questions).length,
      116,
    );
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM collections").get()!.n,
      0,
    );
    const exported = await handleApi(
      new Request(`https://test.local/api/orders/${id}/export.docx`),
      env,
      user,
    );
    assert.equal(exported.status, 200);
    assert.ok(
      decodeURIComponent(exported.headers.get("Content-Disposition")!).includes(
        "HKUCS面试总结.docx",
      ),
    );
    const xml = strFromU8(
      unzipSync(new Uint8Array(await exported.arrayBuffer()))[
        "word/document.xml"
      ],
    );
    assert.ok(xml.includes("4000以内"));
    assert.equal(externalCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    sql.close();
  }
});
