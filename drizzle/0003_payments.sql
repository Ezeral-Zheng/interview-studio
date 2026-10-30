-- Financial ledger intentionally has no cascading order foreign key: private order deletion must not erase funds.
CREATE TABLE payment_intents (
 id TEXT PRIMARY KEY NOT NULL,
 order_id TEXT NOT NULL UNIQUE,
 user_id TEXT NOT NULL,
 provider TEXT NOT NULL CHECK(provider='alipay'),
 trade_no TEXT NOT NULL,
 provider_trade_no TEXT,
 idempotency_key TEXT NOT NULL,
 amount_cents INTEGER NOT NULL CHECK(amount_cents>0),
 currency TEXT NOT NULL CHECK(currency='CNY'),
 app_id TEXT NOT NULL,
 seller_id TEXT NOT NULL,
 status TEXT NOT NULL,
 redirect_url TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 sync_after INTEGER NOT NULL DEFAULT 0,
 refund_request_no TEXT,
 refund_id TEXT,
 refund_status TEXT,
 refund_lease_token TEXT,
 refund_lease_until INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX payment_intent_trade ON payment_intents(provider,trade_no);
CREATE UNIQUE INDEX payment_intent_gateway_trade ON payment_intents(provider,provider_trade_no);
CREATE UNIQUE INDEX payment_intent_user_key ON payment_intents(user_id,idempotency_key);
CREATE UNIQUE INDEX payment_intent_refund_request ON payment_intents(provider,refund_request_no);
CREATE TABLE provider_events (
 provider TEXT NOT NULL,
 event_id TEXT NOT NULL,
 intent_id TEXT NOT NULL,
 status TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(provider,event_id)
);
