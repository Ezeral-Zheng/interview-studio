import test from "node:test";
import assert from "node:assert/strict";
import {
  validateArchive,
  validateEntries,
  hydrateAndBuild,
  safeBuildError,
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

test("build diagnostics expose only allowlisted reasons and never source credentials", () => {
  assert.equal(
    safeBuildError(new Error("Existing source must not be overwritten")),
    "Existing source must not be overwritten",
  );
  assert.equal(
    safeBuildError(new Error("https://private.example/?token=secret")),
    "Verified source build failed. Check source expiry and build configuration.",
  );
});

test("GitHub archives with full commit directory names pass the same path guard", () => {
  validateEntries(
    `Ezeral-Zheng-interview-studio-${sha}/\nEzeral-Zheng-interview-studio-${sha}/package.json\n`,
    sha,
  );
  validateEntries(
    `Ezeral-Zheng-interview-studio-${sha.slice(0, 12)}/\nEzeral-Zheng-interview-studio-${sha.slice(0, 12)}/app/page.tsx\n`,
    sha,
  );
  assert.throws(() =>
    validateEntries(
      `Ezeral-Zheng-interview-studio-${sha.slice(0, -1)}9/\n`,
      sha,
    ),
  );
});
