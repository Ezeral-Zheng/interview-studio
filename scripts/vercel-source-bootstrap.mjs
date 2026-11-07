// Build-only bridge for an authorized private GitHub archive when Vercel's Git
// installation cannot see this repository. Never accepts a GitHub access token.
import { mkdtemp, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

export function validateArchive(urlText, commit) {
  const url = new URL(urlText);
  if (
    !/^[a-f0-9]{40}$/.test(commit ?? "") ||
    url.protocol !== "https:" ||
    url.hostname !== "codeload.github.com" ||
    url.username ||
    url.password ||
    url.hash ||
    !url.pathname.startsWith("/Ezeral-Zheng/interview-studio/") ||
    !url.pathname.endsWith("/" + commit)
  )
    throw new Error("Unverified deployment source");
  return url;
}
export function validateEntries(text, commit) {
  const entries = text.trim().split("\n");
  const prefix = entries[0]?.split("/")[0];
  const revision = prefix?.match(
    /^Ezeral-Zheng-interview-studio-([a-f0-9]{7,40})$/,
  )?.[1];
  if (
    !revision ||
    !commit.startsWith(revision) ||
    entries.some(
      (p) =>
        p.startsWith("/") ||
        p.split("/").includes("..") ||
        (p !== prefix && !p.startsWith(prefix + "/")),
    )
  )
    throw new Error("Unverified archive paths");
}
function run(command, args, options = {}) {
  const r = spawnSync(command, args, { stdio: "inherit", ...options });
  if (r.error || r.status !== 0)
    throw new Error("Deployment build command failed");
  return r;
}
export async function hydrateAndBuild() {
  if (process.env.VERCEL !== "1")
    throw new Error("This entry is only for an isolated Vercel source build");
  try {
    await access("lib");
    throw new Error("Existing source must not be overwritten");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const commit = process.env.SOURCE_COMMIT_SHA;
  const url = validateArchive(process.env.SOURCE_ARCHIVE_URL, commit);
  const origin = process.env.INTERVIEW_API_ORIGIN,
    secret = process.env.INTERVIEW_ORIGIN_SECRET;
  delete process.env.SOURCE_ARCHIVE_URL;
  delete process.env.INTERVIEW_ORIGIN_SECRET;
  delete process.env.INTERVIEW_API_ORIGIN;
  const directory = await mkdtemp(join(tmpdir(), "interview-source-")),
    file = join(directory, "source.tar.gz");
  try {
    let response;
    try {
      response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      throw new Error(
        "Source download failed; obtain a fresh private archive URL",
      );
    }
    if (!response.ok)
      throw new Error("Private source archive unavailable; obtain a fresh URL");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 30 * 1024 * 1024)
      throw new Error("Source archive exceeds limit");
    await writeFile(file, new Uint8Array(bytes));
    const listed = run("tar", ["-tzf", file], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    validateEntries(listed.stdout, commit);
    run("tar", ["-xzf", file, "--strip-components=1", "-C", process.cwd()]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  run("npm", ["run", "install:ci"]);
  run("npm", ["run", "build:vercel"], {
    env: {
      ...process.env,
      INTERVIEW_API_ORIGIN: origin,
      INTERVIEW_ORIGIN_SECRET: secret,
    },
  });
}
export function safeBuildError(error) {
  const allowed = new Set([
    "This entry is only for an isolated Vercel source build",
    "Existing source must not be overwritten",
    "Unverified deployment source",
    "Unverified archive paths",
    "Source download failed; obtain a fresh private archive URL",
    "Private source archive unavailable; obtain a fresh URL",
    "Source archive exceeds limit",
    "Deployment build command failed",
  ]);
  return allowed.has(error?.message)
    ? error.message
    : "Verified source build failed. Check source expiry and build configuration.";
}
if (process.argv[1]?.endsWith("bootstrap.mjs")) {
  hydrateAndBuild().catch((error) => {
    console.error(safeBuildError(error));
    process.exitCode = 1;
  });
}
