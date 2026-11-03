-- OAuth identity linking for Google and Twitter/X sign-in.
-- Applied with: bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0005_oauth.sql

CREATE TABLE IF NOT EXISTS oauth_identities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,
  avatar TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(provider, provider_id)
);

CREATE INDEX IF NOT EXISTS idx_oauth_user ON oauth_identities(user_id);

-- Avatar column for all users (password users can also set one later).
ALTER TABLE users ADD COLUMN avatar TEXT;
