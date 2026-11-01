-- Email delivery plumbing, password reset, and the small amount of state the
-- nightly maintenance job needs.
-- Apply with:
--   bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0004_email_and_ops.sql

-- Nothing is sent from the request path: rows land here and a daily job drains
-- the queue. That keeps a Resend outage from failing a user action.
CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  to_email TEXT NOT NULL,
  to_name TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  send_at TEXT NOT NULL,
  sent_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending ON email_outbox (sent_at, send_at);
CREATE INDEX IF NOT EXISTS idx_outbox_kind ON email_outbox (kind, to_email);

-- Only the SHA-256 of the reset token is stored, so a database leak can't be
-- replayed as a password reset.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id);

CREATE TABLE IF NOT EXISTS system_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

ALTER TABLE letters ADD COLUMN notified_at TEXT;
