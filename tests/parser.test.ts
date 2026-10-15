/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { parseMaterial } from "../lib/parser";
test("DOCX extracts actual paragraphs without opening external relationships", async () => {
  const bytes = zipSync({
    "word/document.xml": strToU8(
      "<w:document><w:p><w:r><w:t>Actual student project and personal contribution.</w:t></w:r></w:p><w:p><w:r><w:t>Limitations &amp; reflections are preserved.</w:t></w:r></w:p></w:document>",
    ),
    "word/_rels/document.xml.rels": strToU8(
      '<Relationship Target="https://external.example/never-fetch"/>',
    ),
  });
  const text = await parseMaterial(
    bytes,
    "cv.docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
  assert.match(text, /contribution\.\nLimitations & reflections/);
});
test("DOCX compressed expansion is rejected before decompression above safety budget", async () => {
  const bytes = zipSync({
    "word/document.xml": strToU8("x".repeat(5 * 1024 * 1024 + 1)),
  });
  await assert.rejects(
    () => parseMaterial(bytes, "cv.docx", "application/octet-stream"),
    (e: any) => e.code === "DOCX_EXPANSION_BUDGET",
  );
});
test("invalid text encoding requests a replacement instead of retrying an unreadable file", async () => {
  await assert.rejects(
    () =>
      parseMaterial(new Uint8Array([255, 254, 253]), "cv.txt", "text/plain"),
    (e: any) => e.code === "TEXT_ENCODING_UNSUPPORTED",
  );
});
test("damaged DOCX asks for replacement instead of spending generation retries", async () => {
  await assert.rejects(
    () =>
      parseMaterial(
        new TextEncoder().encode("not-a-docx-file"),
        "cv.docx",
        "application/octet-stream",
      ),
    (e: any) => e.code === "DOCUMENT_INVALID" && e.status === 422,
  );
});
