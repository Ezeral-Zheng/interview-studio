// Server-only email authentication. All trust decisions use D1 and runtime secrets.
import { ApiError } from "./core";
import type { Identity } from "./api";
import type { RuntimeEnv, Store } from "./store";
import { localEmailPreview, sendLoginCode } from "./email";

const SESSION_COOKIE = "interview_session";
const SESSION_SECONDS = 14 * 24 * 60 * 60;
const CODE_MS = 10 * 60 * 1000;

export const authMode = (env: RuntimeEnv): "email" | "site" =>
  env.AUTH_MODE === "email" ? "email" : "site";

export function requireSameOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  // Deliberately no prefix exemptions: future signed callbacks must dispatch separately.
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    throw new ApiError(403, "ORIGIN_REQUIRED", "此操作需要从本站发起");
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin" && site !== "none")
    throw new ApiError(403, "ORIGIN_REQUIRED", "此操作需要从本站发起");
}

function normalizeEmail(value: unknown) {
  if (typeof value !== "string")
    throw new ApiError(400, "INVALID_EMAIL", "请输入有效邮箱地址");
  const email = value.trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
      email,
    ) ||
    email.split("@")[0].length > 64 ||
    email.startsWith(".") ||
    email.includes("..") ||
    email.includes(".@")
  )
    throw new ApiError(400, "INVALID_EMAIL", "请输入有效邮箱地址");
  return email;
}

const hex = (value: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(value), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const sha256 = async (value: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
async function keyedHash(env: RuntimeEnv, value: string) {
  if (!env.APP_ENCRYPTION_KEY?.trim())
    throw new ApiError(503, "AUTH_UNAVAILABLE", "登录服务尚未配置");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.APP_ENCRYPTION_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)),
  );
}
function randomCode() {
  // Rejection sampling avoids modulo bias for the six-digit space.
  const bytes = new Uint32Array(1);
  do {
    crypto.getRandomValues(bytes);
  } while (bytes[0] >= 4294000000);
  return String(bytes[0] % 1000000).padStart(6, "0");
}
function sessionToken(request: Request) {
  const matches = (request.headers.get("Cookie") ?? "")
    .split(";")
    .map((v) => v.trim())
    .filter((v) => v.startsWith(SESSION_COOKIE + "="));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(SESSION_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : null;
}
export async function sessionIdentity(
  store: Store,
  request: Request,
): Promise<Identity | null> {
  const token = sessionToken(request);
  if (!token) return null;
  const row = await store.first<{ id: string; email: string }>(
    `SELECT u.id,u.email FROM auth_sessions s JOIN auth_users u ON u.id=s.user_id
     WHERE s.token_hash=? AND s.expires_at>? AND s.expires_at<=s.created_at+?`,
    await sha256(token),
    Date.now(),
    SESSION_SECONDS * 1000,
  );
  return row
    ? { userId: row.id, email: row.email, displayName: row.email.split("@")[0] }
    : null;
}
function cookie(request: Request, token: string, seconds: number) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`;
}
export async function logoutSession(store: Store, request: Request) {
  const token = sessionToken(request);
  if (token)
    await store.run(
      "DELETE FROM auth_sessions WHERE token_hash=?",
      await sha256(token),
    );
  return cookie(request, "", 0);
}

export async function requestEmailCode(
  store: Store,
  request: Request,
  input: Record<string, unknown>,
) {
  const email = normalizeEmail(input?.email),
    id = crypto.randomUUID(),
    code = randomCode(),
    time = Date.now();
  const codeHash = await keyedHash(store.env, `code:${id}:${email}:${code}`);
  // CF-Connecting-IP is populated by the trusted edge. Never trust a caller-controlled forwarded chain.
  const ipHash = await keyedHash(
    store.env,
    `ip:${request.headers.get("CF-Connecting-IP") ?? "unknown"}`,
  );
  // A single SQL statement serializes reservations, including cooldown and both rolling limits.
  const reserved = await store.run(
    `INSERT INTO auth_email_codes(id,email,ip_hash,code_hash,status,created_at,expires_at)
     SELECT ?,?,?,?,'pending',?,?
     WHERE NOT EXISTS(SELECT 1 FROM auth_email_codes WHERE email=? AND created_at>?)
     AND (SELECT COUNT(*) FROM auth_email_codes WHERE email=? AND created_at>?)<5
     AND (SELECT COUNT(*) FROM auth_email_codes WHERE ip_hash=? AND created_at>?)<20`,
    id,
    email,
    ipHash,
    codeHash,
    time,
    time + CODE_MS,
    email,
    time - 60000,
    email,
    time - 3600000,
    ipHash,
    time - 3600000,
  );
  if (!reserved.meta.changes) {
    const recent = await store.first<{ id: string }>(
      "SELECT id FROM auth_email_codes WHERE email=? AND created_at>? LIMIT 1",
      email,
      time - 60000,
    );
    throw new ApiError(
      429,
      recent ? "AUTH_COOLDOWN" : "AUTH_RATE_LIMITED",
      recent ? "请等待60秒后再发送验证码" : "发送次数过多，请稍后重试",
    );
  }
  const preview = localEmailPreview(store.env, request);
  try {
    const deliveryId = preview
      ? null
      : await sendLoginCode(store.env, email, code);
    await store.run(
      "UPDATE auth_email_codes SET status=?,delivery_id=? WHERE id=? AND status='pending'",
      preview ? "preview" : "sent",
      deliveryId,
      id,
    );
  } catch (error) {
    await store.run(
      "UPDATE auth_email_codes SET status='failed' WHERE id=?",
      id,
    );
    throw error;
  }
  return {
    ok: true,
    expiresIn: CODE_MS / 1000,
    retryAfter: 60,
    ...(preview ? { devCode: code } : {}),
  };
}

export async function verifyEmailCode(
  store: Store,
  request: Request,
  input: Record<string, unknown>,
) {
  const email = normalizeEmail(input?.email);
  if (typeof input.code !== "string" || !/^\d{6}$/.test(input.code))
    throw new ApiError(400, "INVALID_CODE", "验证码无效或已过期，请重新获取");
  const time = Date.now();
  // Claim one attempt before checking the hash; concurrent guesses cannot bypass the five-try cap.
  // Only the most recent reservation can authenticate, including when its delivery failed.
  const row = await store.first<{ id: string; code_hash: string }>(
    `UPDATE auth_email_codes SET attempts=attempts+1
     WHERE id=(SELECT id FROM auth_email_codes WHERE email=? ORDER BY created_at DESC,rowid DESC LIMIT 1)
     AND status IN ('sent','preview') AND attempts<5 AND expires_at>? RETURNING id,code_hash`,
    email,
    time,
  );
  const hash = await keyedHash(
    store.env,
    `code:${row?.id ?? "missing"}:${email}:${input.code}`,
  );
  if (!row || hash !== row.code_hash)
    throw new ApiError(400, "INVALID_CODE", "验证码无效或已过期，请重新获取");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const oldToken = sessionToken(request);
  const oldTokenHash = oldToken ? await sha256(oldToken) : null;
  const claimTime = Date.now();
  const eligible = `id=?
    AND id=(SELECT id FROM auth_email_codes WHERE email=? ORDER BY created_at DESC,rowid DESC LIMIT 1)
    AND status IN ('sent','preview') AND attempts<=5 AND expires_at>?`;
  const claimParams = [row.id, email, claimTime];
  // D1 batch is one transaction. Gate every write on the still-current code,
  // then consume it in the same transaction. A losing claimant writes nothing;
  // any SQL failure rolls back users, sessions, revocation and consumption together.
  const statements = [
    store.db
      .prepare(
        `INSERT OR IGNORE INTO auth_users(id,email,created_at)
       SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM auth_email_codes WHERE ${eligible})`,
      )
      .bind(crypto.randomUUID(), email, claimTime, ...claimParams),
    store.db
      .prepare(
        `INSERT INTO auth_sessions(token_hash,user_id,created_at,expires_at)
       SELECT ?,id,?,? FROM auth_users WHERE email=?
       AND EXISTS(SELECT 1 FROM auth_email_codes WHERE ${eligible})`,
      )
      .bind(
        tokenHash,
        claimTime,
        claimTime + SESSION_SECONDS * 1000,
        email,
        ...claimParams,
      ),
  ];
  if (oldTokenHash)
    statements.push(
      store.db
        .prepare(
          `DELETE FROM auth_sessions WHERE token_hash=?
       AND EXISTS(SELECT 1 FROM auth_sessions WHERE token_hash=?)`,
        )
        .bind(oldTokenHash, tokenHash),
    );
  statements.push(
    store.db
      .prepare(
        `UPDATE auth_email_codes SET status='consumed',consumed_at=? WHERE ${eligible}
     AND EXISTS(SELECT 1 FROM auth_sessions WHERE token_hash=?)`,
      )
      .bind(claimTime, ...claimParams, tokenHash),
  );
  const result = await store.db.batch(statements);
  if (!result[result.length - 1].meta.changes)
    throw new ApiError(400, "INVALID_CODE", "验证码无效或已过期，请重新获取");
  const user = await store.first<{ id: string }>(
    "SELECT id FROM auth_users WHERE email=?",
    email,
  );
  return {
    identity: { userId: user!.id, email, displayName: email.split("@")[0] },
    cookie: cookie(request, token, SESSION_SECONDS),
  };
}
