import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  primaryKey,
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

// Funds ledger survives deletion of private order data; deliberately no foreign-key cascade.
export const paymentIntents = sqliteTable(
  "payment_intents",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull().unique(),
    userId: text("user_id").notNull(),
    provider: text("provider").notNull(),
    tradeNo: text("trade_no").notNull(),
    providerTradeNo: text("provider_trade_no"),
    idempotencyKey: text("idempotency_key").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull(),
    appId: text("app_id").notNull(),
    sellerId: text("seller_id").notNull(),
    status: text("status").notNull(),
    redirectUrl: text("redirect_url").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    syncAfter: integer("sync_after").notNull().default(0),
    refundRequestNo: text("refund_request_no"),
    refundId: text("refund_id"),
    refundStatus: text("refund_status"),
    refundLeaseToken: text("refund_lease_token"),
    refundLeaseUntil: integer("refund_lease_until").notNull().default(0),
  },
  (t) => [
    uniqueIndex("payment_intent_trade").on(t.provider, t.tradeNo),
    uniqueIndex("payment_intent_gateway_trade").on(
      t.provider,
      t.providerTradeNo,
    ),
    uniqueIndex("payment_intent_user_key").on(t.userId, t.idempotencyKey),
    uniqueIndex("payment_intent_refund_request").on(
      t.provider,
      t.refundRequestNo,
    ),
  ],
);
export const providerEvents = sqliteTable(
  "provider_events",
  {
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    intentId: text("intent_id").notNull(),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.eventId] })],
);
