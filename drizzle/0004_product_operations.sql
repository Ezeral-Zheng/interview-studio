-- Outbox and accounting survive private order deletion. No provider payloads or material text.
CREATE TABLE work_queue (
 order_id TEXT NOT NULL,
 input_version INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 next_run_at INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT,
 lease_until INTEGER NOT NULL DEFAULT 0,
 failures INTEGER NOT NULL DEFAULT 0,
 error_code TEXT,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(order_id,input_version)
);
CREATE INDEX work_queue_due ON work_queue(status,next_run_at,lease_until);
CREATE TABLE programme_keys (
 school_id TEXT NOT NULL,
 canonical_key TEXT NOT NULL,
 programme_id TEXT NOT NULL,
 PRIMARY KEY(school_id,canonical_key)
);
CREATE TABLE knowledge_usage (
 order_id TEXT NOT NULL,
 input_version INTEGER NOT NULL,
 programme_id TEXT NOT NULL,
 knowledge_version INTEGER NOT NULL,
 cache_hit INTEGER NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(order_id,input_version,programme_id,knowledge_version,cache_hit)
);
CREATE TABLE maintenance_state (id TEXT PRIMARY KEY NOT NULL,data TEXT NOT NULL);
