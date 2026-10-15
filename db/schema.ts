import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
export const programmes = sqliteTable("programmes", {
  id: text("id").primaryKey(),
  data: text("data").notNull(),
});
export const knowledgeVersions = sqliteTable("knowledge_versions", {
  id: text("id").primaryKey(),
  programmeId: text("programme_id").notNull(),
  version: integer("version").notNull(),
  data: text("data").notNull(),
});
export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  data: text("data").notNull(),
});
export const adminClaim = sqliteTable("admin_claim", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email").notNull(),
  createdAt: text("created_at").notNull(),
});
export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  status: text("status").notNull(),
  paymentStatus: text("payment_status").notNull(),
  materialVersion: integer("material_version").notNull(),
  data: text("data").notNull(),
});
export const materials = sqliteTable("materials", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  objectKey: text("object_key").notNull(),
  data: text("data").notNull(),
  parsedText: text("parsed_text"),
});
export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    version: integer("version").notNull(),
    status: text("status").notNull(),
    data: text("data").notNull(),
  },
  (t) => [uniqueIndex("jobs_order_version").on(t.orderId, t.version)],
);
export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    version: integer("version").notNull(),
    data: text("data").notNull(),
  },
  (t) => [uniqueIndex("reports_order_version").on(t.orderId, t.version)],
);
export const paymentEvents = sqliteTable(
  "payment_events",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    amount: integer("amount").notNull(),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("payment_idempotency").on(t.idempotencyKey)],
);
export const feedbacks = sqliteTable("feedbacks", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  data: text("data").notNull(),
});
export const refunds = sqliteTable("refunds", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  status: text("status").notNull(),
  data: text("data").notNull(),
});
export const audits = sqliteTable("audits", {
  id: text("id").primaryKey(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  target: text("target").notNull(),
  createdAt: text("created_at").notNull(),
});
export const collections = sqliteTable("collections", {
  programmeId: text("programme_id").primaryKey(),
  status: text("status").notNull(),
  data: text("data").notNull(),
});
export const usageCalls = sqliteTable("usage_calls", {
  id: text("id").primaryKey(),
  jobId: text("job_id").notNull(),
  orderId: text("order_id").notNull(),
  version: integer("version").notNull(),
  kind: text("kind").notNull(),
  reservedTokens: integer("reserved_tokens").notNull(),
  actualTokens: integer("actual_tokens"),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
});
