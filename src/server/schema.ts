import type { D1Database } from "./env";
import { seedState } from "@/lib/yearbook-data";

const DDL = `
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
`;

let ready: Promise<void> | undefined;

/**
 * D1's `exec()` is unreliable with multi-statement DDL (it reports
 * "incomplete input" instead of splitting the script), so the schema is split
 * here and run statement by statement. The same statements live in
 * `migrations/0001_init.sql` for `wrangler d1 execute`.
 */
const DDL_STATEMENTS = DDL.split(/;\s*\n/)
  .map((statement) => statement.trim())
  .filter(Boolean);

/** Create tables (idempotent) and load the demo class once per isolate. */
export function ensureDatabase(db: D1Database): Promise<void> {
  ready ??= (async () => {
    for (const statement of DDL_STATEMENTS) {
      await db.prepare(statement).run();
    }
    await seedDemoData(db);
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}

async function seedDemoData(db: D1Database) {
  const row = await db.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>();
  if ((row?.n ?? 0) > 0) return;

  const statements = [];

  for (const m of seedState.members) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO users (id, email, name, tone, headline, bio, city, joined_at, show_in_directory, quote)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          m.id,
          `${m.id}@riverside.demo`,
          m.name,
          m.tone,
          m.headline,
          m.bio,
          m.city,
          m.joinedAt,
          m.showInDirectory ? 1 : 0,
          m.quote ?? null,
        ),
    );
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO prefs (user_id, anniversary_emails, letter_emails, frequency, show_in_directory)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(
          m.id,
          seedState.prefs.anniversaryEmails ? 1 : 0,
          seedState.prefs.letterEmails ? 1 : 0,
          seedState.prefs.frequency,
          m.showInDirectory ? 1 : 0,
        ),
    );
  }

  for (const c of seedState.classes) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO classes (id, title, school, class_of, cover, privacy, invite_token, created_by, created_at, chapters)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          c.id,
          c.title,
          c.school,
          c.classOf,
          c.cover,
          c.privacy,
          c.inviteToken,
          c.createdBy,
          c.createdAt,
          JSON.stringify(c.chapters),
        ),
    );
  }

  for (const ms of seedState.memberships) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO memberships (id, class_id, user_id, joined_at, role) VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(ms.id, ms.classId, ms.memberId, ms.joinedAt, ms.role),
    );
  }

  for (const m of seedState.memories) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO memories
           (id, class_id, title, event_date, event_date_end, created_at, updated_at, created_by, year, location, cover, tags, participant_ids, quote)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          m.id,
          m.classId,
          m.title,
          m.eventDate,
          m.eventDateEnd ?? null,
          m.createdAt,
          m.updatedAt ?? null,
          m.createdBy,
          m.year,
          m.location ?? null,
          m.cover,
          JSON.stringify(m.tags),
          JSON.stringify(m.participantIds),
          m.quote ?? null,
        ),
    );
    for (const s of m.stories) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO stories (id, memory_id, author_id, shared_at, text, photos)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .bind(s.id, m.id, s.authorId, s.sharedAt, s.text, JSON.stringify(s.photos)),
      );
    }
    for (const c of m.comments) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO comments (id, memory_id, author_id, at, text) VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(c.id, m.id, c.authorId, c.at, c.text),
      );
    }
  }

  for (const l of seedState.letters) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO letters (id, class_id, from_id, to_id, body, created_at, open_at, tell_recipient, revoked_at, read_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          l.id,
          l.classId,
          l.fromId,
          l.toId,
          l.body ?? "",
          l.createdAt,
          l.openAt,
          l.tellRecipient ? 1 : 0,
          l.revokedAt ?? null,
          l.readAt ?? null,
        ),
    );
  }

  await db.batch(statements);
}
