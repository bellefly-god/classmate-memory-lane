-- Real accounts, invite lifecycles and content reports.
-- Applied with: bunx wrangler d1 migrations apply ouryearbook-db --remote

ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN password_salt TEXT;
ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN created_at TEXT;

ALTER TABLE sessions ADD COLUMN last_seen_at TEXT;
ALTER TABLE sessions ADD COLUMN user_agent TEXT;

ALTER TABLE classes ADD COLUMN invite_expires_at TEXT;
ALTER TABLE classes ADD COLUMN invite_revoked_at TEXT;
ALTER TABLE classes ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

-- The seeded class becomes the public showcase everyone can read.
UPDATE classes SET is_sample = 1 WHERE id = 'riverside-2023';

-- Every existing session belongs to the old shared demo account; drop them so
-- each browser picks up its own identity on the next request.
DELETE FROM sessions;
