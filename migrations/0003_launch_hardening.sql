-- Launch hardening: rate limits, upload quota, moderation state, account fields.
-- Apply with:
--   bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0003_launch_hardening.sql

ALTER TABLE users ADD COLUMN email_verified_at TEXT;
ALTER TABLE users ADD COLUMN unsubscribe_token TEXT;

ALTER TABLE reports ADD COLUMN resolved_at TEXT;

-- Hidden rows stay in the database so the class owner can review them, but they
-- are filtered out of every bootstrap payload once enough classmates report them.
ALTER TABLE comments ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stories ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS upload_quota (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  bytes INTEGER NOT NULL DEFAULT 0,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id, status);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits (window_start);
