/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { handleApi } from "../lib/api";
export function setup() {
  const sql = new DatabaseSync(":memory:");
  for (const f of readdirSync(new URL("../drizzle/", import.meta.url)).filter(
    (f) => f.endsWith(".sql"),
  ))
    sql.exec(readFileSync(new URL("../drizzle/" + f, import.meta.url), "utf8"));
  const DB = {
    prepare(query: string) {
      return {
        query,
        args: [] as any[],
        bind(...args: any[]) {
          this.args = args;
          return this;
        },
        async run() {
          const result = sql.prepare(query).run(...this.args);
          return { success: true, meta: { changes: Number(result.changes) } };
        },
        async first() {
          return sql.prepare(query).get(...this.args) ?? null;
        },
        async all() {
          return { results: sql.prepare(query).all(...this.args) };
        },
      };
    },
    async batch(statements: any[]) {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) {
          const result = sql.prepare(s.query).run(...s.args);
          results.push({
            success: true,
            meta: { changes: Number(result.changes) },
          });
        }
        sql.exec("COMMIT");
        return results;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  const objects = new Map<string, Uint8Array>();
  const BUCKET = {
    async list({ prefix = "" } = {}) {
      return {
        objects: [...objects.keys()]
          .filter((key) => key.startsWith(prefix))
          .map((key) => ({ key })),
        truncated: false,
      };
    },
    async put(k: string, v: any) {
      objects.set(k, typeof v === "string" ? new TextEncoder().encode(v) : v);
    },
    async get(k: string) {
      const v = objects.get(k);
      return v
        ? {
            arrayBuffer: async () =>
              v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength),
          }
        : null;
    },
    async delete(k: string) {
      objects.delete(k);
    },
  };
  const env = {
    DB,
    BUCKET,
    ADMIN_EMAILS: "admin@test.local",
    TEST_PAYMENTS_ENABLED: "true",
    APP_ENCRYPTION_KEY: "test-secret",
    ADMIN_BOOTSTRAP_TOKEN: "once-secret",
  } as any;
  return { env, sql, objects };
}
export const user = {
    userId: "u1",
    email: "student@test.local",
    displayName: "Student",
  },
  other = { ...user, userId: "u2" },
  admin = { ...user, userId: "admin", email: "admin@test.local" };
export async function call(
  env: any,
  path: string,
  method = "GET",
  body?: any,
  identity: any = user,
) {
  const res = await handleApi(
    new Request("https://test.local/api" + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
    identity,
  );
  return { status: res.status, body: (await res.json()) as any };
}
// Explicit user steps for tests whose subject is downstream provider/lease behavior.
export async function confirmParsedMaterials(
  env: any,
  id: string,
  identity: any = user,
) {
  const current = await call(env, `/orders/${id}`, "GET", undefined, identity);
  if (current.body.order?.job?.errorCode !== "MATERIAL_REVIEW_REQUIRED")
    throw new Error("Fixture is not awaiting material confirmation");
  return call(
    env,
    `/orders/${id}/material-review`,
    "POST",
    {
      version: current.body.order.materialVersion,
      materials: current.body.order.materials.map((m: any) => ({
        id: m.id,
        action: "confirm",
      })),
    },
    identity,
  );
}
export async function payAndConfirm(
  env: any,
  path: string,
  method: string,
  body: any,
  identity: any = user,
) {
  const result = await call(env, path, method, body, identity);
  if (
    result.status === 200 &&
    result.body.order?.job?.errorCode === "MATERIAL_REVIEW_REQUIRED"
  )
    return confirmParsedMaterials(env, result.body.order.id, identity);
  return result;
}
