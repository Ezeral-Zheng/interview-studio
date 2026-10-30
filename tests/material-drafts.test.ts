import test from "node:test";
import assert from "node:assert/strict";
import {
  makeMaterialDraft,
  submissionDrafts,
  appendExtraFiles,
} from "../lib/material-drafts";
const file = (name: string, size = 50) =>
  new File([new Uint8Array(size)], name);
test("one file selection preserves every extra PDF and Word alongside existing materials", () => {
  const core = [
    makeMaterialDraft("ps", undefined, "PS"),
    makeMaterialDraft("cv", undefined, "CV"),
  ];
  const extra = appendExtraFiles(core, [file("实习.pdf"), file("竞赛.docx")]);
  assert.deepEqual(
    extra.map((d) => d.material.name),
    ["ps.txt", "cv.txt", "实习.pdf", "竞赛.docx"],
  );
  assert.equal(new Set(extra.map((d) => d.material.id)).size, 4);
  assert.equal(core.length, 2);
  const more = appendExtraFiles(extra, [file("科研.PDF")]);
  assert.equal(more.length, 5);
});
test("invitation text is optional and included exactly once together with pasted experience", () => {
  const drafts = [
    makeMaterialDraft("extra", undefined, "Research experience", "科研.txt"),
  ];
  assert.equal(submissionDrafts(drafts, "  ").length, 1);
  const sent = submissionDrafts(drafts, "  英语单面，请准备自我介绍。 ");
  assert.equal(sent.length, 2);
  assert.equal(sent[1].material.kind, "invitation");
  assert.equal(sent[1].text, "英语单面，请准备自我介绍。");
  assert.equal(
    submissionDrafts(sent, "新的邀请内容").filter(
      (d) => d.material.kind === "invitation",
    ).length,
    1,
  );
});
test("invalid batch is rejected before any file is accepted and all upload budgets include invitation", () => {
  const base = [makeMaterialDraft("ps", undefined, "PS")];
  assert.throws(
    () => appendExtraFiles(base, [file("valid.pdf"), file("wrong.png")]),
    /PDF/,
  );
  assert.equal(base.length, 1);
  assert.throws(
    () => appendExtraFiles(base, [file("large.docx", 10 * 1024 * 1024 + 1)]),
    /10MB/,
  );
  const nine = Array.from({ length: 9 }, () =>
    makeMaterialDraft("extra", undefined, "data"),
  );
  assert.throws(
    () => appendExtraFiles(nine, [file("extra.pdf")], "面试邀请"),
    /10份/,
  );
});

test("saving invitation text again replaces the prior invitation and keeps all experience files", async () => {
  const { setup, call } = await import("./harness");
  const { env, objects } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/materials`, "POST", {
    kind: "extra",
    name: "research.txt",
    text: "A complete research experience with personal actions and methods.",
  });
  const first = await call(env, `/orders/${id}/materials`, "POST", {
    kind: "invitation",
    name: "invitation.txt",
    text: "英语单面，请准备自我介绍。",
  });
  const oldId = first.body.order.materials.find(
    (m: { kind: string }) => m.kind === "invitation",
  ).id;
  const next = await call(env, `/orders/${id}/materials`, "POST", {
    kind: "invitation",
    name: "invitation.txt",
    text: "请准备英文自我介绍与项目经历。",
  });
  assert.equal(next.status, 200);
  assert.equal(next.body.order.materials.length, 2);
  assert.equal(
    next.body.order.materials.filter(
      (m: { kind: string }) => m.kind === "invitation",
    ).length,
    1,
  );
  assert.ok(
    !next.body.order.materials.some((m: { id: string }) => m.id === oldId),
  );
  assert.equal(objects.size, 2);
});

test("short invitation text can be parsed without weakening required CV and PS checks", async () => {
  const { parseMaterial } = await import("../lib/parser");
  const data = new TextEncoder().encode("英语单面，请准备自我介绍。");
  assert.equal(
    await parseMaterial(data, "invitation.txt", "text/plain", 1),
    "英语单面，请准备自我介绍。",
  );
  await assert.rejects(
    () => parseMaterial(data, "cv.txt", "text/plain"),
    /正文不足/,
  );
});

test("a short pasted experience survives upload and paid parsing", async () => {
  const { setup, call } = await import("./harness");
  const { env, sql } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"]) {
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "My application includes accounting coursework, a research project and an internship with personal data analysis responsibilities.",
    });
  }
  const text = "实习：整理数据并完成分析报告。";
  const uploaded = await call(env, `/orders/${id}/materials`, "POST", {
    kind: "extra",
    name: "experience.txt",
    text,
  });
  assert.equal(uploaded.status, 200);
  const mid = uploaded.body.order.materials.find(
    (m: { kind: string }) => m.kind === "extra",
  ).id;
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "short-extra",
  });
  const row = sql
    .prepare("SELECT parsed_text FROM materials WHERE id=?")
    .get(mid) as { parsed_text: string | null };
  assert.equal(row.parsed_text, text);
});
