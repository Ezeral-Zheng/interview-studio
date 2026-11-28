import test from "node:test";
import assert from "node:assert/strict";
import { normalizePostUrl, withQuestionPostLinks } from "../lib/post-links";
import { seedProgrammes } from "../lib/seed";
import { setup, call, admin, user } from "./harness";
import { handleApi } from "../lib/api";
import { PDFDocument, PDFName, PDFDict, PDFArray } from "pdf-lib";
const post = "https://www.xiaohongshu.com/explore/6757a343000000000600cb0a";

test("XHS shared note URLs normalize to one post; unrelated or malformed links fail", () => {
  assert.equal(normalizePostUrl(post + "?xsec_token=secret#foo"), post);
  assert.equal(
    normalizePostUrl(
      "https://www.xiaohongshu.com/discovery/item/6757a343000000000600cb0a",
    ),
    post,
  );
  assert.equal(
    normalizePostUrl("http://xhslink.com/a/ABC?share=1"),
    "https://xhslink.com/a/ABC",
  );
  for (const url of [
    "not a url",
    "javascript:alert(1)",
    "https://example.com/foo",
    "https://www.xiaohongshu.com/user/profile/123",
    "https://www.xiaohongshu.com.evil.test/explore/6757a343000000000600cb0a",
  ])
    assert.throws(() => normalizePostUrl(url));
});

test("each unique linked post is stored independently, reused across questions, and removable", () => {
  const p = structuredClone(seedProgrammes[0]);
  const fresh = "https://www.xiaohongshu.com/explore/aaaaaaaaaaaaaaaaaaaaaaaa";
  const next = withQuestionPostLinks(p, "afa-q3", [
    post,
    post + "?share=1",
    fresh,
  ]);
  assert.equal(next.sources!.length, p.sources!.length + 1);
  assert.deepEqual(next.questions!.find((q) => q.id === "afa-q3")!.sourceIds, [
    "afa-S01",
    "xhs-aaaaaaaaaaaaaaaaaaaaaaaa",
  ]);
  const reused = withQuestionPostLinks({ ...p, ...next }, "afa-q4", [fresh]);
  assert.equal(reused.sources!.length, next.sources!.length);
  assert.deepEqual(
    reused.questions!.find((q) => q.id === "afa-q4")!.sourceIds,
    ["xhs-aaaaaaaaaaaaaaaaaaaaaaaa"],
  );
  const removed = withQuestionPostLinks({ ...p, ...reused }, "afa-q3", []);
  assert.deepEqual(
    removed.questions!.find((q) => q.id === "afa-q3")!.sourceIds,
    [],
  );
  assert.equal(removed.sources!.length, next.sources!.length);
  assert.notDeepEqual(p.questions![2].sourceIds, next.questions![2].sourceIds);
});

test("question links persist atomically in a new knowledge version, invalid links leave data unchanged", async () => {
  const { env } = setup();
  const before = (
    await call(env, "/admin/programmes/afa", "GET", undefined, admin)
  ).body.programme;
  const result = await call(
    env,
    "/admin/programmes/afa",
    "PATCH",
    { questionLinks: { questionId: "afa-q3", urls: [post] } },
    admin,
  );
  assert.equal(result.status, 200);
  assert.equal(result.body.programme.version, before.version + 1);
  const saved = (
    await call(env, "/admin/programmes/afa", "GET", undefined, admin)
  ).body.programme;
  assert.deepEqual(
    saved.questions.find((q: { id: string }) => q.id === "afa-q3").sourceIds,
    ["afa-S01"],
  );
  const invalid = await call(
    env,
    "/admin/programmes/afa",
    "PATCH",
    {
      questionLinks: {
        questionId: "afa-q3",
        urls: [post, "https://evil.test/foo"],
      },
    },
    admin,
  );
  assert.equal(invalid.status, 400);
  const after = (
    await call(env, "/admin/programmes/afa", "GET", undefined, admin)
  ).body.programme;
  assert.deepEqual(after, saved);
});

test("PDF core and extension questions preserve their related URLs, including historical reports", async () => {
  const { env, sql } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const paid = await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "post-links-print",
  });
  const report = paid.body.order.report;
  report.extensions[0].sourceIds = ["afa-S01"];
  sql
    .prepare("UPDATE reports SET data=? WHERE id=?")
    .run(JSON.stringify(report), report.id);
  // The original report's URLs must remain visible even after the live knowledge source changes.
  await call(
    env,
    "/admin/programmes/afa",
    "PATCH",
    { questionLinks: { questionId: "afa-q1", urls: [] } },
    admin,
  );
  const exported = await handleApi(
    new Request(
      `https://test.local/api/orders/${id}/export?version=${report.version}`,
    ),
    env,
    user,
  );
  assert.equal(exported.status, 200);
  const pdf = await PDFDocument.load(await exported.arrayBuffer());
  const links = pdf.getPages().flatMap((page) => {
    const annotations = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    return (annotations?.asArray() ?? []).flatMap((ref) => {
      const action = pdf.context
        .lookup(ref, PDFDict)
        .lookupMaybe(PDFName.of("A"), PDFDict);
      const uri = action?.get(PDFName.of("URI"));
      return uri && "decodeText" in uri
        ? [(uri as { decodeText(): string }).decodeText()]
        : [];
    });
  });
  assert.ok(links.filter((url) => url === post).length >= 2);
});
