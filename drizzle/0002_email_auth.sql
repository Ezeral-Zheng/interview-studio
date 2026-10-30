CREATE TABLE auth_users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT UNIQUE NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE auth_email_codes (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','sent','preview','failed','consumed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  delivery_id TEXT
);
CREATE INDEX auth_codes_email_time ON auth_email_codes(email,created_at);
CREATE INDEX auth_codes_ip_time ON auth_email_codes(ip_hash,created_at);
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES auth_users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX auth_sessions_user ON auth_sessions(user_id);
