import test from "node:test";
import assert from "node:assert/strict";
import { deploymentRoutes } from "../deploy/vercel/routes.mjs";
import { publicRequest } from "../deploy/cloudflare/request";
import worker from "../deploy/cloudflare/worker";
import { setup } from "./harness";

const secret = "a".repeat(64);
function environment() {
  const { env } = setup();
  return {
    ...env,
    AUTH_MODE: "email" as const,
    AUTH_LOCAL_PREVIEW: "false",
    APP_PUBLIC_URL: "https://interview.example",
    INTERVIEW_ORIGIN_SECRET: secret,
  };
}
test("deployment uses private API routing before SPA fallback, without caching orders", () => {
  const config = deploymentRoutes("https://api.example", secret);
  const route = config.routes[0];
  assert.equal(route.dest, "https://api.example/api/$1");
  assert.equal(route.headers!["Vercel-CDN-Cache-Control"], "no-store");
  assert.equal(route.transforms![0].op, "set");
  assert.equal(route.transforms![0].args, secret);
  for (const origin of [
    "http://api.example",
    "https://name:password@api.example",
    "https://api.example/subpath",
    "https://api.example?x=1",
  ])
    assert.throws(() => deploymentRoutes(origin, secret));
  assert.throws(() => deploymentRoutes("https://api.example", "too-short"));
});
test("trusted proxy preserves callback bytes, query and cookies, and strips spoofed Sites identity", async () => {
  const raw = "sign=abc%2B123&app_id=123&trade_status=TRADE_SUCCESS";
  const request = await publicRequest(
    new Request(
      "https://backend.workers.dev/api/payments/webhooks/alipay?test=1",
      {
        method: "POST",
        headers: {
          "x-interview-origin-secret": secret,
          "oai-authenticated-user-id": "forged",
          "oai-authenticated-user-email": "forged@example.com",
          Origin: "https://interview.example",
          Cookie: "interview_session=example",
          "Content-Type": "application/x-www-form-urlencoded",
          "x-real-ip": "203.0.113.12",
        },
        body: raw,
      },
    ),
    environment(),
  );
  assert.equal(
    request.url,
    "https://interview.example/api/payments/webhooks/alipay?test=1",
  );
  assert.equal(await request.text(), raw);
  assert.equal(request.headers.get("Cookie"), "interview_session=example");
  assert.equal(request.headers.get("CF-Connecting-IP"), "203.0.113.12");
  assert.equal(request.headers.get("oai-authenticated-user-email"), null);
  assert.equal(request.headers.get("x-interview-origin-secret"), null);
});
test("untrusted origin and public preview authentication fail closed", async () => {
  await assert.rejects(
    () =>
      publicRequest(
        new Request("https://backend.workers.dev/api/bootstrap"),
        environment(),
      ),
    /ORIGIN_UNAUTHORIZED/,
  );
  for (const fields of [
    { AUTH_MODE: "site" as const },
    { AUTH_LOCAL_PREVIEW: "true" },
    { APP_PUBLIC_URL: "http://interview.example" },
  ])
    await assert.rejects(
      () =>
        publicRequest(
          new Request("https://backend.workers.dev/api/bootstrap", {
            headers: { "x-interview-origin-secret": secret },
          }),
          { ...environment(), ...fields },
        ),
      /BACKEND_NOT_CONFIGURED/,
    );
});
test("backend checks email sessions and CSRF after proxy normalization", async () => {
  const env = environment(),
    headers = { "x-interview-origin-secret": secret };
  assert.equal(
    (
      await worker.fetch(
        new Request("https://backend.workers.dev/api/bootstrap"),
        env,
      )
    ).status,
    403,
  );
  const bootstrap = await worker.fetch(
    new Request("https://backend.workers.dev/api/bootstrap", { headers }),
    env,
  );
  assert.equal(bootstrap.status, 200);
  assert.equal(((await bootstrap.json()) as { user: unknown }).user, null);
  const forged = new Request("https://backend.workers.dev/api/orders", {
    method: "POST",
    headers: {
      ...headers,
      Origin: "https://interview.example",
      "Content-Type": "application/json",
      "oai-authenticated-user-id": "forged",
      "oai-authenticated-user-email": "forged@example.com",
    },
    body: JSON.stringify({ programmeId: "afa", productType: "summary" }),
  });
  assert.equal((await worker.fetch(forged, env)).status, 401);
  const csrf = new Request("https://backend.workers.dev/api/auth/code", {
    method: "POST",
    headers: {
      ...headers,
      Origin: "https://attacker.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: "student@example.com" }),
  });
  assert.equal((await worker.fetch(csrf, env)).status, 403);
});
test("proxy supports the full existing 10 MB upload without parsing or altering the stream", async () => {
  const body = new Uint8Array(10 * 1024 * 1024);
  body[0] = 7;
  body[body.length - 1] = 9;
  const req = await publicRequest(
    new Request("https://backend.workers.dev/api/orders/id/materials", {
      method: "POST",
      headers: {
        "x-interview-origin-secret": secret,
        Origin: "https://interview.example",
      },
      body,
    }),
    environment(),
  );
  const result = new Uint8Array(await req.arrayBuffer());
  assert.equal(result.length, body.length);
  assert.equal(result[0], 7);
  assert.equal(result.at(-1), 9);
});

test("provider callback is reachable directly but unsigned payments are rejected", async () => {
  const env = environment();
  const callback = await worker.fetch(
    new Request("https://backend.workers.dev/api/payments/webhooks/alipay", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "trade_status=TRADE_SUCCESS&sign=forged",
    }),
    env,
  );
  assert.equal(callback.status, 400);
  assert.equal(await callback.text(), "fail");
  for (const [method, path] of [
    ["GET", "/api/payments/webhooks/alipay"],
    ["POST", "/api/payments/webhooks/alipay/other"],
    ["POST", "/api/internal/maintenance"],
  ])
    assert.equal(
      (
        await worker.fetch(
          new Request("https://backend.workers.dev" + path, { method }),
          env,
        )
      ).status,
      403,
    );
});
test("bootstrap identifies sandbox payment without exposing its credentials", async () => {
  const env = environment();
  env.ALIPAY_ENV = "sandbox";
  const response = await worker.fetch(
    new Request("https://backend.workers.dev/api/bootstrap", {
      headers: { "x-interview-origin-secret": secret },
    }),
    env,
  );
  const data = (await response.json()) as {
    settings: { alipayEnvironment: string; alipayConfigured: boolean };
  };
  assert.equal(data.settings.alipayEnvironment, "sandbox");
  assert.equal(data.settings.alipayConfigured, false);
});
