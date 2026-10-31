import { getBindings, type D1Database } from "./env";
import { ensureDatabase } from "./schema";
import { startSession } from "./auth";
import type {
  Bootstrap,
  ClassInput,
  LetterInput,
  MemoryInput,
  MemoryPatch,
  PrefsPatch,
  ProfilePatch,
} from "@/lib/api-types";
import type {
  ClassSpace,
  Comment,
  FutureLetter,
  Member,
  Membership,
  Memory,
  NotificationPreference,
  Story,
  YearChapter,
} from "@/lib/yearbook-data";
import { yearOf } from "@/lib/format";

/* ------------------------------------------------------------------ */
/* rows                                                                */
/* ------------------------------------------------------------------ */

type UserRow = {
  id: string;
  email: string;
  name: string;
  tone: number;
  headline: string;
  bio: string;
  city: string;
  joined_at: string;
  show_in_directory: number;
  quote: string | null;
};

type ClassRow = {
  id: string;
  title: string;
  school: string;
  class_of: number;
  cover: string;
  privacy: string;
  invite_token: string;
  created_by: string;
  created_at: string;
  chapters: string;
};

type MembershipRow = {
  id: string;
  class_id: string;
  user_id: string;
  joined_at: string;
  role: string;
};

type MemoryRow = {
  id: string;
  class_id: string;
  title: string;
  event_date: string;
  event_date_end: string | null;
  created_at: string;
  updated_at: string | null;
  created_by: string;
  year: number;
  location: string | null;
  cover: string;
  tags: string;
  participant_ids: string;
  quote: string | null;
};

type StoryRow = {
  id: string;
  memory_id: string;
  author_id: string;
  shared_at: string;
  text: string;
  photos: string;
};

type CommentRow = {
  id: string;
  memory_id: string;
  author_id: string;
  at: string;
  text: string;
};

type LetterRow = {
  id: string;
  class_id: string;
  from_id: string;
  to_id: string;
  body: string;
  created_at: string;
  open_at: string;
  tell_recipient: number;
  revoked_at: string | null;
  read_at: string | null;
};

type PrefsRow = {
  user_id: string;
  anniversary_emails: number;
  letter_emails: number;
  frequency: string;
  show_in_directory: number;
};

const parseJson = <T,>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

const today = () => new Date().toISOString().slice(0, 10);
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

const toMember = (r: UserRow): Member => ({
  id: r.id,
  name: r.name,
  tone: r.tone,
  headline: r.headline,
  bio: r.bio,
  city: r.city,
  joinedAt: r.joined_at,
  showInDirectory: r.show_in_directory === 1,
  ...(r.quote ? { quote: r.quote } : {}),
});

const toClass = (r: ClassRow): ClassSpace => ({
  id: r.id,
  title: r.title,
  school: r.school,
  classOf: r.class_of,
  cover: r.cover,
  privacy: r.privacy === "classmates-only" ? "classmates-only" : "invite-only",
  inviteToken: r.invite_token,
  createdBy: r.created_by,
  createdAt: r.created_at,
  chapters: parseJson<YearChapter[]>(r.chapters, []),
});

const toMembership = (r: MembershipRow): Membership => ({
  id: r.id,
  classId: r.class_id,
  memberId: r.user_id,
  joinedAt: r.joined_at,
  role: r.role === "owner" ? "owner" : "member",
});

const toMemory = (r: MemoryRow, stories: Story[], comments: Comment[]): Memory => ({
  id: r.id,
  classId: r.class_id,
  title: r.title,
  eventDate: r.event_date,
  eventDateEnd: r.event_date_end ?? undefined,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? undefined,
  createdBy: r.created_by,
  year: r.year,
  location: r.location ?? undefined,
  cover: r.cover,
  tags: parseJson<string[]>(r.tags, []),
  participantIds: parseJson<string[]>(r.participant_ids, []),
  quote: r.quote ?? undefined,
  stories,
  comments,
});

const toStory = (r: StoryRow): Story => ({
  id: r.id,
  authorId: r.author_id,
  sharedAt: r.shared_at,
  text: r.text,
  photos: parseJson<Story["photos"]>(r.photos, []),
});

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  authorId: r.author_id,
  at: r.at,
  text: r.text,
});

/* ------------------------------------------------------------------ */
/* bootstrap                                                           */
/* ------------------------------------------------------------------ */

const placeholders = (n: number) => Array.from({ length: n }, () => "?").join(",");

export async function bootstrap(userId: string, signedIn: boolean): Promise<Bootstrap> {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const [meRow, prefRow] = await Promise.all([
    db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first<UserRow>(),
    db.prepare("SELECT * FROM prefs WHERE user_id = ?").bind(userId).first<PrefsRow>(),
  ]);

  const classRows = await db
    .prepare(
      `SELECT c.* FROM classes c
       JOIN memberships m ON m.class_id = c.id
       WHERE m.user_id = ?
       ORDER BY c.created_at ASC`,
    )
    .bind(userId)
    .all<ClassRow>();

  const classes = classRows.results.map(toClass);
  const classIds = classes.map((c) => c.id);

  let memberships: Membership[] = [];
  let members: Member[] = [];
  let memories: Memory[] = [];
  let letters: FutureLetter[] = [];

  if (classIds.length > 0) {
    const inClause = placeholders(classIds.length);

    const [msRows, userRows, memoryRows, storyRows, commentRows] = await Promise.all([
      db
        .prepare(`SELECT * FROM memberships WHERE class_id IN (${inClause})`)
        .bind(...classIds)
        .all<MembershipRow>(),
      db
        .prepare(
          `SELECT DISTINCT u.* FROM users u
           JOIN memberships m ON m.user_id = u.id
           WHERE m.class_id IN (${inClause})`,
        )
        .bind(...classIds)
        .all<UserRow>(),
      db
        .prepare(`SELECT * FROM memories WHERE class_id IN (${inClause})`)
        .bind(...classIds)
        .all<MemoryRow>(),
      db
        .prepare(
          `SELECT s.* FROM stories s
           JOIN memories m ON m.id = s.memory_id
           WHERE m.class_id IN (${inClause})`,
        )
        .bind(...classIds)
        .all<StoryRow>(),
      db
        .prepare(
          `SELECT c.* FROM comments c
           JOIN memories m ON m.id = c.memory_id
           WHERE m.class_id IN (${inClause})`,
        )
        .bind(...classIds)
        .all<CommentRow>(),
    ]);

    memberships = msRows.results.map(toMembership);
    members = userRows.results.map(toMember);

    const storiesByMemory = new Map<string, Story[]>();
    for (const row of storyRows.results) {
      const list = storiesByMemory.get(row.memory_id) ?? [];
      list.push(toStory(row));
      storiesByMemory.set(row.memory_id, list);
    }
    const commentsByMemory = new Map<string, Comment[]>();
    for (const row of commentRows.results) {
      const list = commentsByMemory.get(row.memory_id) ?? [];
      list.push(toComment(row));
      commentsByMemory.set(row.memory_id, list);
    }

    memories = memoryRows.results.map((row) =>
      toMemory(
        row,
        (storiesByMemory.get(row.id) ?? []).sort((a, b) => a.sharedAt.localeCompare(b.sharedAt)),
        (commentsByMemory.get(row.id) ?? []).sort((a, b) => a.at.localeCompare(b.at)),
      ),
    );
  }

  const letterRows = await db
    .prepare("SELECT * FROM letters WHERE to_id = ? OR from_id = ? ORDER BY open_at ASC")
    .bind(userId, userId)
    .all<LetterRow>();

  const now = today();
  letters = letterRows.results.map((row) => {
    const mine = row.from_id === userId;
    const unlocked = row.open_at.slice(0, 10) <= now;
    const letter: FutureLetter = {
      id: row.id,
      classId: row.class_id,
      fromId: row.from_id,
      toId: row.to_id,
      createdAt: row.created_at,
      openAt: row.open_at,
      tellRecipient: row.tell_recipient === 1,
      revokedAt: row.revoked_at ?? undefined,
      readAt: row.read_at ?? undefined,
    };
    if (mine || unlocked) letter.body = row.body;
    return letter;
  });

  const me = meRow ? toMember(meRow) : undefined;

  return {
    signedIn,
    currentUserId: userId,
    members: me && !members.some((m) => m.id === me.id) ? [me, ...members] : members,
    classes,
    memberships,
    memories,
    letters,
    prefs: {
      anniversaryEmails: prefRow?.anniversary_emails === 1,
      letterEmails: prefRow?.letter_emails === 1,
      frequency:
        prefRow?.frequency === "monthly" || prefRow?.frequency === "quarterly"
          ? prefRow.frequency
          : "yearly",
      showInDirectory:
        prefRow?.show_in_directory === 1 || (prefRow === null && (me?.showInDirectory ?? true)),
    },
  };
}

/* ------------------------------------------------------------------ */
/* authorization helpers                                               */
/* ------------------------------------------------------------------ */

async function membershipOf(db: D1Database, userId: string, classId: string) {
  return db
    .prepare("SELECT role FROM memberships WHERE class_id = ? AND user_id = ?")
    .bind(classId, userId)
    .first<{ role: string }>();
}

async function assertMember(db: D1Database, userId: string, classId: string) {
  const row = await membershipOf(db, userId, classId);
  if (!row) throw new Error("You're not a member of this class.");
  return row.role === "owner" ? "owner" : "member";
}

async function classIdOfMemory(db: D1Database, memoryId: string) {
  const row = await db
    .prepare("SELECT class_id FROM memories WHERE id = ?")
    .bind(memoryId)
    .first<{ class_id: string }>();
  if (!row) throw new Error("That memory no longer exists.");
  return row.class_id;
}

/* ------------------------------------------------------------------ */
/* mutations                                                           */
/* ------------------------------------------------------------------ */

export async function addStory(userId: string, memoryId: string, text: string, photos: string[]) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const classId = await classIdOfMemory(db, memoryId);
  await assertMember(db, userId, classId);

  const trimmed = text.trim();
  if (!trimmed) throw new Error("Write a few sentences first.");
  if (trimmed.length > 4000) throw new Error("That paragraph is too long (4000 characters max).");

  const story: Story = {
    id: uid("story"),
    authorId: userId,
    sharedAt: today(),
    text: trimmed,
    photos: photos.slice(0, 3).map((src) => ({ src, alt: "Photo added with this story" })),
  };

  await db
    .prepare(
      "INSERT INTO stories (id, memory_id, author_id, shared_at, text, photos) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(story.id, memoryId, story.authorId, story.sharedAt, story.text, JSON.stringify(story.photos))
    .run();
  await db
    .prepare("UPDATE memories SET updated_at = ? WHERE id = ?")
    .bind(today(), memoryId)
    .run();

  return story.id;
}

export async function addComment(userId: string, memoryId: string, text: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const classId = await classIdOfMemory(db, memoryId);
  await assertMember(db, userId, classId);

  const trimmed = text.trim();
  if (!trimmed) throw new Error("Write something first.");
  if (trimmed.length > 600) throw new Error("Comments are limited to 600 characters.");

  const id = uid("comment");
  await db
    .prepare("INSERT INTO comments (id, memory_id, author_id, at, text) VALUES (?, ?, ?, ?, ?)")
    .bind(id, memoryId, userId, today(), trimmed)
    .run();
  return id;
}

export async function deleteComment(userId: string, commentId: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const row = await db
    .prepare("SELECT author_id FROM comments WHERE id = ?")
    .bind(commentId)
    .first<{ author_id: string }>();
  if (!row) return;
  if (row.author_id !== userId) throw new Error("You can only delete your own comments.");
  await db.prepare("DELETE FROM comments WHERE id = ?").bind(commentId).run();
}

export async function createMemory(userId: string, input: MemoryInput) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  await assertMember(db, userId, input.classId);

  const title = input.title.trim();
  if (!title) throw new Error("Give the memory a title.");
  if (!input.eventDate) throw new Error("Add the date it happened.");

  const id = uid("memory");
  const photos = (input.photos ?? []).filter(Boolean).slice(0, 6);
  const memory: Memory = {
    id,
    classId: input.classId,
    title,
    eventDate: input.eventDate,
    eventDateEnd: input.eventDateEnd ?? undefined,
    createdAt: today(),
    createdBy: userId,
    year: yearOf(input.eventDate),
    location: input.location ?? undefined,
    cover: photos[0] ?? "",
    tags: input.tags.slice(0, 8),
    participantIds: input.participantIds,
    quote: input.quote ?? undefined,
    stories: [],
    comments: [],
  };

  const statements = [
    db
      .prepare(
        `INSERT INTO memories
         (id, class_id, title, event_date, event_date_end, created_at, created_by, year, location, cover, tags, participant_ids, quote)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        memory.id,
        memory.classId,
        memory.title,
        memory.eventDate,
        memory.eventDateEnd ?? null,
        memory.createdAt,
        memory.createdBy,
        memory.year,
        memory.location ?? null,
        memory.cover,
        JSON.stringify(memory.tags),
        JSON.stringify(memory.participantIds),
        memory.quote ?? null,
      ),
  ];

  if (input.story?.trim()) {
    statements.push(
      db
        .prepare(
          "INSERT INTO stories (id, memory_id, author_id, shared_at, text, photos) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(
          uid("story"),
          id,
          userId,
          today(),
          input.story.trim(),
          JSON.stringify(photos.map((src) => ({ src, alt: "Photo added with this memory" }))),
        ),
    );
  }

  await db.batch(statements);
  return id;
}

export async function updateMemory(userId: string, memoryId: string, patch: MemoryPatch) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const row = await db
    .prepare("SELECT class_id, created_by FROM memories WHERE id = ?")
    .bind(memoryId)
    .first<{ class_id: string; created_by: string }>();
  if (!row) throw new Error("That memory no longer exists.");

  const role = await assertMember(db, userId, row.class_id);
  if (row.created_by !== userId && role !== "owner") {
    throw new Error("Only the classmate who added this memory, or the class owner, can edit it.");
  }

  const title = patch.title.trim();
  if (!title) throw new Error("Give the memory a title.");

  await db
    .prepare(
      `UPDATE memories SET title = ?, event_date = ?, event_date_end = ?, location = ?, tags = ?,
       participant_ids = ?, year = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(
      title,
      patch.eventDate,
      patch.eventDateEnd ?? null,
      patch.location ?? null,
      JSON.stringify(patch.tags.slice(0, 8)),
      JSON.stringify(patch.participantIds),
      yearOf(patch.eventDate),
      today(),
      memoryId,
    )
    .run();
}

export async function createClass(userId: string, input: ClassInput) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const school = input.school.trim();
  if (!school) throw new Error("Add the school name.");
  if (!Number.isFinite(input.classOf) || input.classOf < 1950 || input.classOf > 2100) {
    throw new Error("Enter a graduation year between 1950 and 2100.");
  }

  const id = uid("class");
  const token = uid("invite");
  const now = today();
  const space: ClassSpace = {
    id,
    title: input.title.trim() || `${school} · Class of ${input.classOf}`,
    school,
    classOf: input.classOf,
    cover: input.cover,
    privacy: input.privacy,
    inviteToken: token,
    createdBy: userId,
    createdAt: now,
    chapters: [],
  };

  await db.batch([
    db
      .prepare(
        `INSERT INTO classes (id, title, school, class_of, cover, privacy, invite_token, created_by, created_at, chapters)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        space.id,
        space.title,
        space.school,
        space.classOf,
        space.cover,
        space.privacy,
        space.inviteToken,
        space.createdBy,
        space.createdAt,
        "[]",
      ),
    db
      .prepare(
        "INSERT INTO memberships (id, class_id, user_id, joined_at, role) VALUES (?, ?, ?, ?, 'owner')",
      )
      .bind(uid("ms"), id, userId, now),
  ]);

  return { id, inviteToken: token };
}

export async function joinClass(userId: string, token: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const norm = token.trim().split("/").filter(Boolean).pop() ?? "";
  const row = await db
    .prepare("SELECT id FROM classes WHERE invite_token = ? OR id = ?")
    .bind(norm, norm)
    .first<{ id: string }>();
  if (!row) throw new Error("That invite link doesn't match a class.");

  await db
    .prepare(
      "INSERT OR IGNORE INTO memberships (id, class_id, user_id, joined_at, role) VALUES (?, ?, ?, ?, 'member')",
    )
    .bind(uid("ms"), row.id, userId, today())
    .run();

  return row.id;
}

export async function updateProfile(userId: string, patch: ProfilePatch) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const sets: string[] = [];
  const values: unknown[] = [];
  if (typeof patch.name === "string" && patch.name.trim()) {
    sets.push("name = ?");
    values.push(patch.name.trim().slice(0, 80));
  }
  if (typeof patch.bio === "string") {
    sets.push("bio = ?");
    values.push(patch.bio.trim().slice(0, 400));
  }
  if (typeof patch.city === "string") {
    sets.push("city = ?");
    values.push(patch.city.trim().slice(0, 80));
  }
  if (typeof patch.showInDirectory === "boolean") {
    sets.push("show_in_directory = ?");
    values.push(patch.showInDirectory ? 1 : 0);
  }
  if (sets.length) {
    await db
      .prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`)
      .bind(...values, userId)
      .run();
  }
  if (typeof patch.showInDirectory === "boolean") {
    await db
      .prepare(
        `INSERT INTO prefs (user_id, show_in_directory) VALUES (?, ?)
         ON CONFLICT(user_id) DO UPDATE SET show_in_directory = excluded.show_in_directory`,
      )
      .bind(userId, patch.showInDirectory ? 1 : 0)
      .run();
  }
}

export async function createLetter(userId: string, input: LetterInput) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  await assertMember(db, userId, input.classId);

  const recipient = await membershipOf(db, input.toId, input.classId);
  if (!recipient) throw new Error("That classmate isn't in this class.");

  const body = input.body.trim();
  if (body.length < 10) throw new Error("Write at least a couple of sentences.");
  if (input.openAt <= today()) throw new Error("Pick a date in the future.");

  const id = uid("letter");
  await db
    .prepare(
      `INSERT INTO letters (id, class_id, from_id, to_id, body, created_at, open_at, tell_recipient)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.classId, userId, input.toId, body, today(), input.openAt, input.tellRecipient ? 1 : 0)
    .run();
  return id;
}

export async function updateLetter(userId: string, id: string, patch: { body: string; openAt: string; tellRecipient: boolean }) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const row = await db
    .prepare("SELECT from_id, open_at, revoked_at FROM letters WHERE id = ?")
    .bind(id)
    .first<{ from_id: string; open_at: string; revoked_at: string | null }>();
  if (!row) throw new Error("That letter no longer exists.");
  if (row.from_id !== userId) throw new Error("You can only edit your own letters.");
  if (row.revoked_at) throw new Error("This letter was withdrawn.");
  if (row.open_at.slice(0, 10) <= today()) throw new Error("This letter already unlocked.");

  const body = patch.body.trim();
  if (body.length < 10) throw new Error("Write at least a couple of sentences.");
  if (patch.openAt <= today()) throw new Error("Pick a date in the future.");

  await db
    .prepare("UPDATE letters SET body = ?, open_at = ?, tell_recipient = ? WHERE id = ?")
    .bind(body, patch.openAt, patch.tellRecipient ? 1 : 0, id)
    .run();
}

export async function revokeLetter(userId: string, id: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const row = await db
    .prepare("SELECT from_id, open_at FROM letters WHERE id = ?")
    .bind(id)
    .first<{ from_id: string; open_at: string }>();
  if (!row) return;
  if (row.from_id !== userId) throw new Error("You can only withdraw your own letters.");
  if (row.open_at.slice(0, 10) <= today()) throw new Error("This letter already unlocked.");
  await db.prepare("UPDATE letters SET revoked_at = ? WHERE id = ?").bind(today(), id).run();
}

export async function markLetterRead(userId: string, id: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  await db
    .prepare("UPDATE letters SET read_at = ? WHERE id = ? AND to_id = ?")
    .bind(today(), id, userId)
    .run();
}

/**
 * Returns a letter body. Sealed letters stay sealed against the real clock;
 * `asOf` only exists so the prototype's demo clock can preview the unlocked UI.
 */
export async function openLetter(userId: string, id: string, asOf?: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);
  const row = await db
    .prepare("SELECT * FROM letters WHERE id = ? AND (to_id = ? OR from_id = ?)")
    .bind(id, userId, userId)
    .first<LetterRow>();
  if (!row) throw new Error("That letter isn't in your box.");
  if (row.revoked_at) throw new Error("This letter was withdrawn.");

  const unlocked = row.open_at.slice(0, 10) <= today();
  const demoUnlocked = Boolean(asOf && row.open_at.slice(0, 10) <= asOf);
  if (!unlocked && !demoUnlocked && row.from_id !== userId) {
    throw new Error("This letter is still sealed.");
  }

  if (row.to_id === userId && !row.read_at) {
    await db.prepare("UPDATE letters SET read_at = ? WHERE id = ?").bind(today(), id).run();
  }
  return { body: row.body, openAt: row.open_at };
}

export async function updatePrefs(userId: string, patch: PrefsPatch) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  await db
    .prepare(
      `INSERT INTO prefs (user_id, anniversary_emails, letter_emails, frequency, show_in_directory)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         anniversary_emails = excluded.anniversary_emails,
         letter_emails = excluded.letter_emails,
         frequency = excluded.frequency,
         show_in_directory = excluded.show_in_directory`,
    )
    .bind(
      userId,
      patch.anniversaryEmails ? 1 : 0,
      patch.letterEmails ? 1 : 0,
      patch.frequency ?? "yearly",
      patch.showInDirectory === false ? 0 : 1,
    )
    .run();
}

/* ------------------------------------------------------------------ */
/* auth                                                                */
/* ------------------------------------------------------------------ */

export async function signIn(email: string, name?: string) {
  const { DB: db } = getBindings();
  await ensureDatabase(db);

  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("Enter a valid email address.");

  let row = await db.prepare("SELECT * FROM users WHERE email = ?").bind(normalized).first<UserRow>();

  if (!row) {
    const id = uid("user");
    const display = (name?.trim() || normalized.split("@")[0] || "Classmate").slice(0, 60);
    const now = today();
    await db
      .prepare(
        `INSERT INTO users (id, email, name, tone, headline, bio, city, joined_at, show_in_directory)
         VALUES (?, ?, ?, ?, ?, '', '', ?, 1)`,
      )
      .bind(id, normalized, display, Math.floor(Math.random() * 5) + 1, "New here", now)
      .run();
    await db
      .prepare("INSERT OR IGNORE INTO prefs (user_id, show_in_directory) VALUES (?, 1)")
      .bind(id)
      .run();
    row = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
  }

  if (!row) throw new Error("Could not create that account.");
  await startSession(db, row.id);
  return { userId: row.id, name: row.name };
}
