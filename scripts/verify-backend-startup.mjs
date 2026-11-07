import { Miniflare } from "miniflare";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = fileURLToPath(
  new URL("../outputs/cloudflare-backend/", import.meta.url),
);
const runtime = new Miniflare({
  modules: [
    "worker.js",
    ...readdirSync(root).filter(
      (name) => name.endsWith(".js") && name !== "worker.js",
    ),
  ].map((name) => ({ type: "ESModule", path: root + name })),
  modulesRoot: root,
  modulesRules: [{ type: "ESModule", include: ["**/*.js"], fallthrough: true }],
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  cf: false,
  d1Databases: ["DB"],
  r2Buckets: ["BUCKET"],
  bindings: {
    AUTH_MODE: "email",
    AUTH_LOCAL_PREVIEW: "false",
    APP_PUBLIC_URL: "https://startup.example",
    INTERVIEW_ORIGIN_SECRET: "a".repeat(64),
  },
});
try {
  const response = await runtime.dispatchFetch(
    "https://startup.example/api/bootstrap",
  );
  assert.equal(
    response.status,
    403,
    "Worker must initialize and reject an unauthenticated origin",
  );
  console.log(
    "Worker startup verified in isolated workerd; no provider calls made.",
  );
} finally {
  await runtime.dispose();
}
