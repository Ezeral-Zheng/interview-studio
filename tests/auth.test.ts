/* eslint-disable @typescript-eslint/no-explicit-any -- Exercise hostile HTTP payloads and the real SQLite boundary. */
import test from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../lib/api";
import { setup, admin } from "./harness";

function fixture() {
  const f = setup();
  Object.assign(f.env, { AUTH_MODE: "email", AUTH_LOCAL_PREVIEW: "true" });
  return f;
}
async function request(
  env: any,
  path: string,
  options: {
    body?: any;
    method?: string;
    cookie?: string;
    host?: string;
    origin?: string | null;
    ip?: string;
  } = {},
) {
  const host = options.host ?? "http://localhost:3000";
  const method = options.method ?? (options.body ? "POST" : "GET");
  const headers = new Headers({ "Content-Type": "application/json" });
  if (options.origin !== null) headers.set("Origin", options.origin ?? host);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.ip) headers.set("CF-Connecting-IP", options.ip);
  const res = await handleApi(
    new Request(host + "/api" + path, {
      method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }),
    env,
    admin,
  );
  return {
    status: res.status,
    body: (await res.json()) as any,
    cookie: res.headers.get("set-cookie"),
  };
}
async function login(env: any, email = "Student@Test.Local", cookie?: string) {
  const sent = await request(env, "/auth/code", { body: { email } });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.match(sent.body.devCode, /^\d{6}$/);
  return request(env, "/auth/verify", {
    body: { email, code: sent.body.devCode, isAdmin: true, role: "admin" },
    cookie,
  });
}

test("email mode rejects the supplied Sites identity and advertises request-scoped auth settings", async () => {
  const { env, sql } = fixture();
  sql.prepare("INSERT INTO settings(id,data) VALUES('main',?)").run(
    JSON.stringify({
      authMode: "site",
      localEmailPreview: true,
      emailDeliveryConfigured: true,
    }),
  );
  const b = await request(env, "/bootstrap");
  assert.equal(b.body.user, null);
  assert.equal(b.body.settings.authMode, "email");
  assert.equal(b.body.settings.emailDeliveryConfigured, false);
  assert.equal(b.body.settings.localEmailPreview, true);
  const publicHost = await request(env, "/bootstrap", {
    host: "https://public.example",
  });
  assert.equal(publicHost.body.settings.localEmailPreview, false);
  assert.equal(
    (
      await request(env, "/orders", {
        body: { programmeId: "afa", userId: "admin", role: "admin" },
      })
    ).status,
    401,
  );
});

test("OTP login normalizes email to a stable UUID account and ignores client role", async () => {
  const { env, sql } = fixture();
  const signed = await login(env, "  Student@Test.Local  ");
  assert.equal(signed.status, 200);
  assert.match(signed.body.user.id, /^[0-9a-f-]{36}$/);
  assert.equal(signed.body.user.email, "student@test.local");
  assert.equal(signed.body.user.name, "student");
  assert.equal(signed.body.user.isAdmin, false);
  assert.match(signed.cookie!, /HttpOnly/);
  assert.match(signed.cookie!, /SameSite=Lax/);
  assert.match(signed.cookie!, /Path=\//);
  assert.match(signed.cookie!, /Max-Age=1209600/);
  assert.equal(
    (await request(env, "/auth/session", { cookie: signed.cookie! })).body.user
      .id,
    signed.body.user.id,
  );
  sql.prepare("UPDATE auth_email_codes SET created_at=created_at-61000").run();
  const again = await login(env, "student@test.local", signed.cookie!);
  assert.equal(again.body.user.id, signed.body.user.id);
  assert.notEqual(again.cookie, signed.cookie);
  assert.equal(
    (await request(env, "/auth/session", { cookie: signed.cookie! })).body.user,
    null,
  );
  assert.equal(
    (await request(env, "/admin", { cookie: again.cookie! })).status,
    403,
  );
  const dbText = JSON.stringify(
    sql.prepare("SELECT * FROM auth_sessions").all(),
  );
  assert.equal(
    dbText.includes(again.cookie!.split(";")[0].split("=")[1]),
    false,
  );
});

test("OTP is single-use even when verifications race", async () => {
  const { env } = fixture();
  const sent = await request(env, "/auth/code", {
    body: { email: "a@test.local" },
  });
  const results = await Promise.all(
    Array.from({ length: 6 }, () =>
      request(env, "/auth/verify", {
        body: { email: "a@test.local", code: sent.body.devCode },
      }),
    ),
  );
  assert.deepEqual(
    results.map((r) => r.status).sort(),
    [200, 400, 400, 400, 400, 400],
  );
});

test("expired codes and codes after five wrong guesses cannot log in", async () => {
  for (const expired of [true, false]) {
    const { env, sql } = fixture();
    const sent = await request(env, "/auth/code", {
      body: { email: "a@test.local" },
    });
    if (expired) sql.prepare("UPDATE auth_email_codes SET expires_at=0").run();
    else
      for (let i = 0; i < 5; i++) {
        const wrong = sent.body.devCode === "000000" ? "000001" : "000000";
        assert.equal(
          (
            await request(env, "/auth/verify", {
              body: { email: "a@test.local", code: wrong },
            })
          ).status,
          400,
        );
      }
    const verified = await request(env, "/auth/verify", {
      body: { email: "a@test.local", code: sent.body.devCode },
    });
    assert.equal(verified.status, 400);
    assert.equal(verified.body.code, "INVALID_CODE");
  }
});

test("send cooldown and rolling email/IP limits are enforced atomically", async () => {
  const { env, sql } = fixture();
  const sent = await Promise.all(
    Array.from({ length: 3 }, () =>
      request(env, "/auth/code", { body: { email: "limit@test.local" } }),
    ),
  );
  assert.deepEqual(sent.map((r) => r.status).sort(), [200, 429, 429]);
  for (let i = 1; i < 5; i++) {
    sql
      .prepare("UPDATE auth_email_codes SET created_at=created_at-61000")
      .run();
    assert.equal(
      (
        await request(env, "/auth/code", {
          body: { email: "limit@test.local" },
        })
      ).status,
      200,
    );
  }
  sql.prepare("UPDATE auth_email_codes SET created_at=created_at-61000").run();
  assert.equal(
    (await request(env, "/auth/code", { body: { email: "limit@test.local" } }))
      .body.code,
    "AUTH_RATE_LIMITED",
  );
  for (let i = 0; i < 15; i++)
    assert.equal(
      (
        await request(env, "/auth/code", {
          body: { email: `other${i}@test.local` },
        })
      ).status,
      200,
    );
  assert.equal(
    (
      await request(env, "/auth/code", {
        body: { email: "too-many@test.local" },
      })
    ).status,
    429,
  );
});

test("session forgery, expiry and logout revoke access", async () => {
  const { env, sql } = fixture();
  for (const cookie of [
    "interview_session=forged",
    "interview_session=" + "a".repeat(64),
  ])
    assert.equal(
      (await request(env, "/auth/session", { cookie })).body.user,
      null,
    );
  const signed = await login(env);
  const out = await request(env, "/auth/logout", {
    method: "POST",
    cookie: signed.cookie!,
  });
  assert.equal(out.status, 200);
  assert.match(out.cookie!, /Max-Age=0/);
  assert.equal(
    (await request(env, "/auth/session", { cookie: signed.cookie! })).body.user,
    null,
  );
  sql.prepare("UPDATE auth_email_codes SET created_at=created_at-61000").run();
  const again = await login(env);
  sql.prepare("UPDATE auth_sessions SET expires_at=0").run();
  assert.equal(
    (await request(env, "/auth/session", { cookie: again.cookie! })).body.user,
    null,
  );
});

test("email mutations require exact same-origin Origin, including login/logout", async () => {
  const { env } = fixture();
  for (const origin of [
    null,
    "https://evil.example",
    "null",
    "http://localhost:9999",
  ])
    for (const path of [
      "/auth/code",
      "/auth/verify",
      "/auth/logout",
      "/orders",
    ])
      assert.equal(
        (
          await request(env, path, {
            method: "POST",
            body: { email: "a@test.local", code: "123456" },
            origin,
          })
        ).status,
        403,
      );
});

test("missing mail credentials fail closed and public hosts never reveal devCode", async () => {
  const { env, sql } = fixture();
  const sent = await request(env, "/auth/code", {
    body: { email: "a@test.local" },
    host: "https://public.example",
  });
  assert.equal(sent.status, 503);
  assert.equal(sent.body.code, "EMAIL_UNAVAILABLE");
  assert.equal("devCode" in sent.body, false);
  assert.equal(
    (sql.prepare("SELECT status FROM auth_email_codes").get() as any).status,
    "failed",
  );
  env.AUTH_LOCAL_PREVIEW = "false";
  assert.equal(
    (await request(env, "/auth/code", { body: { email: "b@test.local" } }))
      .status,
    503,
  );
});

test("Resend uses server credentials, HTTPS cookie and no leaked OTP; delivery failure cannot verify", async (t) => {
  const { env, sql } = fixture();
  Object.assign(env, {
    EMAIL_API_KEY: "fake-key",
    EMAIL_FROM: "Login <login@example.com>",
  });
  let capturedCode = "";
  let fail = false;
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      assert.equal(input, "https://api.resend.com/emails");
      assert.equal(
        new Headers(init?.headers).get("Authorization"),
        "Bearer fake-key",
      );
      const message = JSON.parse(String(init?.body));
      assert.equal(message.from, env.EMAIL_FROM);
      assert.deepEqual(message.to, ["a@test.local"]);
      capturedCode = message.text.match(/\d{6}/)[0];
      return Response.json(
        fail ? { message: "provider failed" } : { id: "fake-message" },
        { status: fail ? 500 : 200 },
      );
    },
  );
  const host = "https://public.example";
  const sent = await request(env, "/auth/code", {
    host,
    body: { email: "a@test.local" },
  });
  assert.equal(sent.status, 200);
  assert.equal("devCode" in sent.body, false);
  assert.equal(
    JSON.stringify(
      sql.prepare("SELECT * FROM auth_email_codes").all(),
    ).includes(capturedCode),
    false,
  );
  const signed = await request(env, "/auth/verify", {
    host,
    body: { email: "a@test.local", code: capturedCode },
  });
  assert.equal(signed.status, 200);
  assert.match(signed.cookie!, /; Secure/);
  sql.prepare("UPDATE auth_email_codes SET created_at=created_at-61000").run();
  fail = true;
  assert.equal(
    (
      await request(env, "/auth/code", {
        host,
        body: { email: "a@test.local" },
      })
    ).status,
    503,
  );
  assert.equal(
    (
      await request(env, "/auth/verify", {
        host,
        body: { email: "a@test.local", code: capturedCode },
      })
    ).status,
    400,
  );
});

test("validates email/code, requires secret, supports explicit Sites mode and server admin allowlist", async () => {
  const { env } = fixture();
  for (const email of [
    "",
    "no-at",
    "a b@test.local",
    "a@b",
    "a".repeat(255) + "@test.local",
    ["a@test.local"],
  ])
    assert.equal(
      (await request(env, "/auth/code", { body: { email } })).status,
      400,
    );
  assert.equal(
    (
      await request(env, "/auth/verify", {
        body: { email: "a@test.local", code: 123456 },
      })
    ).status,
    400,
  );
  assert.equal((await login(env, "ADMIN@Test.Local")).body.user.isAdmin, true);
  delete env.APP_ENCRYPTION_KEY;
  assert.equal(
    (await request(env, "/auth/code", { body: { email: "b@test.local" } }))
      .status,
    503,
  );
  env.AUTH_MODE = "site";
  assert.equal((await request(env, "/bootstrap")).body.user.id, admin.userId);
  assert.equal(
    (await request(env, "/auth/code", { body: { email: "a@test.local" } }))
      .status,
    404,
  );
});

test("null JSON auth payloads fail as client input instead of internal errors", async () => {
  const { env } = fixture();
  for (const endpoint of ["code", "verify"]) {
    const result = await handleApi(
      new Request(`http://localhost:3000/api/auth/${endpoint}`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: "null",
      }),
      env,
      admin,
    );
    assert.equal(result.status, 400);
  }
});

test("preview is opt-in on exact loopback hosts; fifth guess may succeed and credentials never reach bootstrap", async () => {
  const { env } = fixture();
  for (const host of ["http://127.0.0.1:3000", "http://[::1]:3000"]) {
    assert.equal(
      (await request(env, "/bootstrap", { host })).body.settings
        .localEmailPreview,
      true,
    );
  }
  for (const host of [
    "https://localhost.example.com",
    "https://127.0.0.1.example.com",
  ])
    assert.equal(
      (await request(env, "/bootstrap", { host })).body.settings
        .localEmailPreview,
      false,
    );
  const sent = await request(env, "/auth/code", {
    body: { email: "fifth@test.local" },
  });
  const wrong = sent.body.devCode === "000000" ? "000001" : "000000";
  for (let i = 0; i < 4; i++)
    await request(env, "/auth/verify", {
      body: { email: "fifth@test.local", code: wrong },
    });
  assert.equal(
    (
      await request(env, "/auth/verify", {
        body: { email: "fifth@test.local", code: sent.body.devCode },
      })
    ).status,
    200,
  );
  Object.assign(env, {
    EMAIL_API_KEY: "private-email-key",
    EMAIL_FROM: "private-sender@example.com",
  });
  const bootstrap = await request(env, "/bootstrap");
  assert.equal(bootstrap.body.settings.emailDeliveryConfigured, true);
  assert.equal(
    JSON.stringify(bootstrap.body).includes("private-email-key"),
    false,
  );
  assert.equal(
    JSON.stringify(bootstrap.body).includes("private-sender@example.com"),
    false,
  );
});

test("a failed D1 auth batch rolls back code consumption and all session changes, permitting retry", async () => {
  for (const existingAccount of [false, true]) {
    const { env, sql } = fixture();
    const previous = existingAccount ? await login(env) : null;
    if (previous)
      sql
        .prepare("UPDATE auth_email_codes SET created_at=created_at-61000")
        .run();
    const email = "student@test.local";
    const sent = await request(env, "/auth/code", { body: { email } });
    const previousSessionCount = (
      sql.prepare("SELECT COUNT(*) n FROM auth_sessions").get() as any
    ).n;
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = async (statements: any[]) =>
      batch([
        ...statements,
        // Real SQL failure after all auth writes: the harness transaction must roll back everything.
        env.DB.prepare(
          "INSERT INTO auth_missing_table_for_fault_injection VALUES(1)",
        ),
      ]);
    const failed = await request(env, "/auth/verify", {
      body: { email, code: sent.body.devCode },
      cookie: previous?.cookie ?? undefined,
    });
    assert.equal(failed.status, 500);
    assert.equal(failed.body.code, "INTERNAL_ERROR");
    assert.equal(failed.cookie, null);
    assert.equal(
      JSON.stringify(failed.body).includes(sent.body.devCode),
      false,
    );
    const latest = sql
      .prepare(
        "SELECT * FROM auth_email_codes ORDER BY created_at DESC,rowid DESC LIMIT 1",
      )
      .get() as any;
    assert.equal(JSON.stringify(failed.body).includes(latest.code_hash), false);
    assert.equal(latest.status, "preview");
    assert.equal(latest.consumed_at, null);
    assert.equal(latest.attempts, 1);
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM auth_users").get() as any).n,
      existingAccount ? 1 : 0,
    );
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM auth_sessions").get() as any).n,
      previousSessionCount,
    );
    if (previous)
      assert.equal(
        (await request(env, "/auth/session", { cookie: previous.cookie! })).body
          .user.id,
        previous.body.user.id,
      );
    env.DB.batch = batch;
    const retried = await request(env, "/auth/verify", {
      body: { email, code: sent.body.devCode },
      cookie: previous?.cookie ?? undefined,
    });
    assert.equal(retried.status, 200);
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM auth_sessions").get() as any).n,
      1,
    );
    if (previous) {
      assert.equal(retried.body.user.id, previous.body.user.id);
      assert.equal(
        (await request(env, "/auth/session", { cookie: previous.cookie! })).body
          .user,
        null,
      );
    }
  }
});

test("a concurrent newer code reservation invalidates an already-read older code, even if delivery fails", async () => {
  for (const deliveryFails of [false, true]) {
    const { env, sql } = fixture();
    const email = "race@test.local";
    const sent = await request(env, "/auth/code", { body: { email } });
    let release!: () => void;
    let reached!: () => void;
    const paused = new Promise<void>((resolve) => {
      release = resolve;
    });
    const candidateRead = new Promise<void>((resolve) => {
      reached = resolve;
    });
    const prepare = env.DB.prepare.bind(env.DB);
    let intercept = true;
    env.DB.prepare = (query: string) => {
      const statement = prepare(query);
      if (
        intercept &&
        query.includes("UPDATE auth_email_codes SET attempts=attempts+1")
      ) {
        intercept = false;
        const first = statement.first.bind(statement);
        statement.first = async () => {
          const candidate = await first();
          reached();
          await paused;
          return candidate;
        };
      }
      return statement;
    };
    const verifying = request(env, "/auth/verify", {
      body: { email, code: sent.body.devCode },
    });
    await candidateRead;
    sql
      .prepare("UPDATE auth_email_codes SET created_at=created_at-61000")
      .run();
    if (deliveryFails) env.AUTH_LOCAL_PREVIEW = "false";
    const newer = await request(env, "/auth/code", { body: { email } });
    release();
    assert.equal(newer.status, deliveryFails ? 503 : 200);
    const oldResult = await verifying;
    assert.equal(oldResult.status, 400);
    assert.equal(oldResult.body.code, "INVALID_CODE");
    assert.equal(oldResult.cookie, null);
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM auth_users").get() as any).n,
      0,
    );
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM auth_sessions").get() as any).n,
      0,
    );
    assert.equal(
      (
        sql
          .prepare(
            "SELECT COUNT(*) n FROM auth_email_codes WHERE status='consumed'",
          )
          .get() as any
      ).n,
      0,
    );
    if (!deliveryFails)
      assert.equal(
        (
          await request(env, "/auth/verify", {
            body: { email, code: newer.body.devCode },
          })
        ).status,
        200,
      );
  }
});
