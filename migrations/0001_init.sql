-- OurYearbook schema (D1 / SQLite)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tone INTEGER NOT NULL DEFAULT 1,
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  joined_at TEXT NOT NULL,
  show_in_directory INTEGER NOT NULL DEFAULT 1,
  quote TEXT
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  school TEXT NOT NULL,
  class_of INTEGER NOT NULL,
  cover TEXT NOT NULL,
  privacy TEXT NOT NULL DEFAULT 'invite-only',
  invite_token TEXT UNIQUE NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  chapters TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS memberships (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  UNIQUE (class_id, user_id)
);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_date_end TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  created_by TEXT NOT NULL,
  year INTEGER NOT NULL,
  location TEXT,
  cover TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  participant_ids TEXT NOT NULL DEFAULT '[]',
  quote TEXT
);

CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shared_at TEXT NOT NULL,
  text TEXT NOT NULL,
  photos TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS letters (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  open_at TEXT NOT NULL,
  tell_recipient INTEGER NOT NULL DEFAULT 1,
  revoked_at TEXT,
  read_at TEXT
);

CREATE TABLE IF NOT EXISTS prefs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  anniversary_emails INTEGER NOT NULL DEFAULT 0,
  letter_emails INTEGER NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL DEFAULT 'yearly',
  show_in_directory INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  content_type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_memories_class ON memories (class_id, event_date);
CREATE INDEX IF NOT EXISTS idx_stories_memory ON stories (memory_id);
CREATE INDEX IF NOT EXISTS idx_comments_memory ON comments (memory_id);
CREATE INDEX IF NOT EXISTS idx_letters_to ON letters (to_id, open_at);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships (user_id);
