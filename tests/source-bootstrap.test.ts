import test from "node:test";
import assert from "node:assert/strict";
import {
  validateArchive,
  validateEntries,
  hydrateAndBuild,
} from "../scripts/vercel-source-bootstrap.mjs";
const sha = "1234567890abcdef1234567890abcdef12345678";
test("Vercel bootstrap accepts only the expected private repository and exact revision", () => {
  assert.equal(
    validateArchive(
      `https://codeload.github.com/Ezeral-Zheng/interview-studio/legacy.tar.gz/${sha}?token=ephemeral`,
      sha,
    ).hostname,
    "codeload.github.com",
  );
  for (const url of [
    `http://codeload.github.com/Ezeral-Zheng/interview-studio/legacy.tar.gz/${sha}`,
    `https://attacker.example/Ezeral-Zheng/interview-studio/legacy.tar.gz/${sha}`,
    `https://codeload.github.com/other/repo/tar.gz/${sha}`,
    `https://username:password@codeload.github.com/Ezeral-Zheng/interview-studio/tar.gz/${sha}`,
  ])
    assert.throws(() => validateArchive(url, sha));
});
test("source extraction rejects traversal, mixed roots and a different revision", () => {
  validateEntries(
    "Ezeral-Zheng-interview-studio-1234567/\nEzeral-Zheng-interview-studio-1234567/package.json\n",
    sha,
  );
  for (const entries of [
    "/etc/passwd",
    "Ezeral-Zheng-interview-studio-1234567/\n../outside",
    "wrong-abcdefg/\nwrong-abcdefg/a",
    "Ezeral-Zheng-interview-studio-1234567/\nother/file",
  ])
    assert.throws(() => validateEntries(entries, sha));
});
test("source bootstrap refuses to replace the current checkout", async () => {
  const previous = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    await assert.rejects(() => hydrateAndBuild(), /must not be overwritten/);
  } finally {
    if (previous === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous;
  }
});
