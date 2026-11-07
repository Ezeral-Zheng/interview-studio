import type {
  Order,
  Programme,
  Job,
  PublicSettings,
  Material,
  Report,
  Feedback,
  Refund,
} from "./types";
import { ApiError } from "./core";
import { usageJobDataSql } from "./usage";
import { seedProgrammes } from "./seed";
import curatedAfa from "./curated-afa.json" with { type: "json" };
import { alipayConfigured } from "./alipay";
import { emailDeliveryConfigured, localEmailPreview } from "./email";
export type RuntimeEnv = {
  REPORT_FORMAT_VERSION?: string;
  BACKGROUND_PROCESSING?: string;
  MAINTENANCE_TOKEN?: string;
  MATERIAL_RETENTION_DAYS?: string;
  ORDER_TOKEN_BUDGET?: string;
  AUTH_MODE?: "email" | "site";
  AUTH_LOCAL_PREVIEW?: string;
  EMAIL_API_KEY?: string;
  EMAIL_FROM?: string;
  DB?: D1Database;
  BUCKET?: R2Bucket;
  ADMIN_EMAILS?: string;
  ADMIN_BOOTSTRAP_TOKEN?: string;
  APP_ENCRYPTION_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  TIKHUB_API_KEY?: string;
  BAIDU_OCR_API_KEY?: string;
  BAIDU_OCR_SECRET_KEY?: string;
  TEST_PAYMENTS_ENABLED?: string;
  ALIPAY_ENV?: "sandbox" | "production";
  ALIPAY_NOTIFY_URL?: string;
  ALIPAY_APP_ID?: string;
  ALIPAY_SELLER_ID?: string;
  ALIPAY_PRIVATE_KEY?: string;
  ALIPAY_PUBLIC_KEY?: string;
  APP_PUBLIC_URL?: string;
};
export type Settings = PublicSettings & { encryptedApiKey?: string };
export const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export class Store {
  db: D1Database;
  env: RuntimeEnv;
  constructor(env: RuntimeEnv) {
    if (!env.DB)
      throw new ApiError(
        503,
        "DATABASE_UNAVAILABLE",
        "数据库尚未连接，请联系运营者",
      );
    this.db = env.DB;
    this.env = env;
  }
  async run(sql: string, ...values: unknown[]) {
    return this.db
      .prepare(sql)
      .bind(...values)
      .run();
  }
  async first<T>(sql: string, ...values: unknown[]) {
    return this.db
      .prepare(sql)
      .bind(...values)
      .first<T>();
  }
  async all<T>(sql: string, ...values: unknown[]) {
    return (
      await this.db
        .prepare(sql)
        .bind(...values)
        .all<T>()
    ).results;
  }
  async json<T>(table: string, id: string): Promise<T | null> {
    const row = await this.first<{ data: string }>(
      `SELECT data FROM ${table} WHERE id=?`,
      id,
    );
    return row ? JSON.parse(row.data) : null;
  }
  async list<T>(table: string, where = "", ...values: unknown[]): Promise<T[]> {
    return (
      await this.all<{ data: string }>(
        `SELECT data FROM ${table} ${where}`,
        ...values,
      )
    ).map((r) => JSON.parse(r.data));
  }
  async init() {
    for (const p of seedProgrammes) {
      await this.run(
        "INSERT OR IGNORE INTO programmes(id,data) VALUES(?,?)",
        p.id,
        JSON.stringify(p),
      );
      await this.run(
        "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) VALUES(?,?,?,?)",
        p.id + "-1",
        p.id,
        1,
        JSON.stringify(p),
      );
    }
    // Upgrade only the untouched historical bootstrap; preserve all administrative edits.
    const afa = await this.json<Programme>("programmes", "afa");
    if (
      this.env.REPORT_FORMAT_VERSION === "4" &&
      afa?.version === 1 &&
      afa.questionCount === 8 &&
      afa.sourceCount === 26
    ) {
      const next = curatedAfa as Programme;
      await this.run(
        "UPDATE programmes SET data=? WHERE id='afa' AND json_extract(data,'$.version')=1",
        JSON.stringify(next),
      );
      await this.run(
        "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) VALUES(?,?,?,?)",
        "afa-2",
        "afa",
        2,
        JSON.stringify(next),
      );
    }
  }
  async settings(): Promise<Settings> {
    const stored =
      (await this.json<Partial<Settings>>("settings", "main")) ?? {};
    return {
      ...{
        price: 99,
        summaryPrice: 19.9,
        contact: "请通过订单反馈联系运营者",
        serviceDescription:
          "面向一个学生、一个具体专业的双语面试准备包。面试流程、完整历史题目，以及结合真实背景的逐题双语回答与讨论思路。",
        testPayments: this.env.TEST_PAYMENTS_ENABLED === "true",
        providerConfigured: !!this.env.DEEPSEEK_API_KEY,
        model: "deepseek-flash",
      },
      ...stored,
      testPayments: this.env.TEST_PAYMENTS_ENABLED === "true",
      providerConfigured: !!(
        stored.encryptedApiKey || this.env.DEEPSEEK_API_KEY
      ),
    };
  }
  async publicSettings(request?: Request): Promise<PublicSettings> {
    const s = await this.settings();
    return {
      alipayConfigured: alipayConfigured(this.env),
      alipayEnvironment:
        this.env.ALIPAY_ENV === "sandbox" ? "sandbox" : "production",
      paymentMethods: [
        ...(s.testPayments ? ["test" as const] : []),
        ...(alipayConfigured(this.env) ? ["alipay" as const] : []),
      ],
      paymentMode: alipayConfigured(this.env)
        ? "live"
        : s.testPayments
          ? "test"
          : "unavailable",
      authMode: this.env.AUTH_MODE === "email" ? "email" : "site",
      emailDeliveryConfigured: emailDeliveryConfigured(this.env),
      localEmailPreview: localEmailPreview(this.env, request),
      price: s.price,
      summaryPrice: s.summaryPrice,
      contact: s.contact,
      serviceDescription: s.serviceDescription,
      testPayments: s.testPayments,
      providerConfigured: s.providerConfigured,
      model: s.model,
    };
  }
  async saveSettings(settings: Settings) {
    await this.run(
      "INSERT INTO settings(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
      "main",
      JSON.stringify(settings),
    );
  }
  async programme(id: string) {
    const p = await this.json<Programme>("programmes", id);
    if (!p) throw new ApiError(404, "PROGRAMME_NOT_FOUND", "项目不存在");
    return p;
  }
  async programmeSave(p: Programme) {
    const data = JSON.stringify(p);
    await this.db.batch([
      this.db
        .prepare(
          "INSERT INTO programmes(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
        )
        .bind(p.id, data),
      this.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) VALUES(?,?,?,?)",
        )
        .bind(p.id + "-" + p.version, p.id, p.version, data),
    ]);
  }
  async programmePatch(p: Programme, expectedVersion: number) {
    const data = JSON.stringify(p);
    const results = await this.db.batch([
      this.db
        .prepare(
          "UPDATE programmes SET data=? WHERE id=? AND json_extract(data,'$.version')=? AND NOT EXISTS(SELECT 1 FROM collections WHERE programme_id=programmes.id AND status='running')",
        )
        .bind(data, p.id, expectedVersion),
      this.db
        .prepare(
          "INSERT OR IGNORE INTO knowledge_versions(id,programme_id,version,data) SELECT ?,id,?,data FROM programmes WHERE id=? AND data=?",
        )
        .bind(p.id + "-" + p.version, p.version, p.id, data),
    ]);
    if (!results[0].meta.changes)
      throw new ApiError(
        409,
        "PROGRAMME_CHANGED",
        "专业资料正在采集或版本已变化，请稍后刷新再修改",
      );
  }
  async order(id: string, userId?: string): Promise<Order> {
    const row = await this.first<{
      data: string;
      status: string;
      payment_status: string;
      material_version: number;
    }>(
      "SELECT * FROM orders WHERE id=?" + (userId ? " AND user_id=?" : ""),
      ...[id, ...(userId ? [userId] : [])],
    );
    if (!row) throw new ApiError(404, "ORDER_NOT_FOUND", "订单不存在");
    const o: Order = {
      ...JSON.parse(row.data),
      status: row.status,
      paymentStatus: row.payment_status,
      materialVersion: row.material_version,
    };
    const materialRows = await this.all<{
      data: string;
      parsed_text: string | null;
    }>("SELECT data,parsed_text FROM materials WHERE order_id=?", id);
    o.materials = materialRows.map((row) => {
      const material: Material & { documentParse?: unknown } = {
        ...JSON.parse(row.data),
      };
      delete material.documentParse;
      delete material.text;
      if (
        ["paid", "test_paid"].includes(o.paymentStatus) &&
        !material.expiredAt
      )
        material.text = row.parsed_text || "";
      return material;
    });
    const jobs = await this.all<{ data: string; status: string }>(
      "SELECT data,status FROM jobs WHERE order_id=? ORDER BY version DESC",
      id,
    );
    o.job = jobs[0]
      ? { ...JSON.parse(jobs[0].data), status: jobs[0].status }
      : undefined;
    o.reports = await this.list<Report>(
      "reports",
      "WHERE order_id=? ORDER BY version DESC",
      id,
    );
    o.report = o.reports[0];
    o.feedbacks = await this.list<Feedback>(
      "feedbacks",
      "WHERE order_id=?",
      id,
    );
    o.refunds = await this.list<Refund>("refunds", "WHERE order_id=?", id);
    return o;
  }
  async orderHistory(userId: string, params = new URLSearchParams()) {
    const limit = Math.min(20, Math.max(1, Number(params.get("limit")) || 20));
    const cursor = params.get("cursor");
    if (cursor && !/^[1-9]\d{0,15}$/.test(cursor))
      throw new ApiError(400, "INVALID_CURSOR", "订单分页位置无效");
    const status = params.get("status") || "",
      query = (params.get("q") || "").trim().slice(0, 100);
    const rows = await this.all<{
      cursor: number;
      data: string;
      status: string;
      payment_status: string;
      material_version: number;
    }>(
      "SELECT rowid cursor,data,status,payment_status,material_version FROM orders WHERE user_id=? AND (?='' OR rowid<?) AND (?='' OR status=?) AND (?='' OR instr(lower(id||' '||COALESCE(json_extract(data,'$.school'),'')||' '||COALESCE(json_extract(data,'$.programmeName'),'')),lower(?))>0) ORDER BY rowid DESC LIMIT ?",
      userId,
      cursor || "",
      Number(cursor) || Number.MAX_SAFE_INTEGER,
      status,
      status,
      query,
      query,
      Math.floor(limit) + 1,
    );
    const page = rows.slice(0, Math.floor(limit));
    const orders: Order[] = page.map((row) => {
      const data = JSON.parse(row.data) as Order;
      return {
        id: data.id,
        productType: data.productType ?? "personalized",
        userId: data.userId,
        programmeId: data.programmeId,
        school: data.school,
        programmeName: data.programmeName,
        status: row.status,
        paymentStatus: row.payment_status,
        amount: data.amount,
        testMode: data.testMode,
        fictional: data.fictional,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        materialVersion: row.material_version,
        materials: [],
      };
    });
    return {
      orders,
      nextCursor: rows.length > limit ? String(page.at(-1)!.cursor) : null,
    };
  }
  orderGuard(o: Order, expectedVersion: number) {
    return {
      sql: "id=? AND payment_status=? AND material_version=? AND status NOT IN ('refunding','refunded','cancelled','processing') AND NOT EXISTS(SELECT 1 FROM payment_intents WHERE order_id=orders.id AND status='pending')",
      params: [o.id, o.paymentStatus, expectedVersion],
    };
  }
  orderUpdate(o: Order, expectedVersion: number) {
    const data = {
        ...o,
        materials: [],
        job: undefined,
        report: undefined,
        reports: undefined,
        feedbacks: undefined,
        refunds: undefined,
        updatedAt: now(),
      },
      guard = this.orderGuard(o, expectedVersion);
    return this.db
      .prepare(
        `UPDATE orders SET status=?,material_version=?,data=? WHERE ${guard.sql}`,
      )
      .bind(o.status, o.materialVersion, JSON.stringify(data), ...guard.params);
  }
  async mutateOrder(
    o: Order,
    expectedVersion: number,
    mutations: D1PreparedStatement[] = [],
  ) {
    const results = await this.db.batch([
      ...mutations,
      this.orderUpdate(o, expectedVersion),
    ]);
    if (!results.at(-1)?.meta.changes)
      throw new ApiError(
        409,
        "ORDER_CHANGED",
        "订单付款、退款、处理状态或材料版本已变化，请刷新后重试",
      );
  }
  async saveOrder(o: Order, expectedVersion = o.materialVersion - 1) {
    await this.mutateOrder(o, expectedVersion);
  }
  async createOrder(o: Order) {
    await this.run(
      "INSERT INTO orders(id,user_id,status,payment_status,material_version,data) VALUES(?,?,?,?,?,?)",
      o.id,
      o.userId,
      o.status,
      o.paymentStatus,
      o.materialVersion,
      JSON.stringify(o),
    );
  }
  async audit(actor: string, action: string, target: string) {
    await this.run(
      "INSERT INTO audits(id,actor,action,target,created_at) VALUES(?,?,?,?,?)",
      uid(),
      actor,
      action,
      target,
      now(),
    );
  }
  async jobSave(j: Job) {
    await this.run(
      `UPDATE jobs SET status=?,data=${usageJobDataSql} WHERE id=?`,
      j.status,
      JSON.stringify({ ...j, updatedAt: now() }),
      j.id,
    );
  }
}
