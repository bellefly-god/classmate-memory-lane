import { getBindings, type D1Database } from "./env";
import { assertSchema } from "./schema";
import {
  startSession,
  endAllSessions,
  consumeRateLimit,
  countSessions,
} from "./auth";
import { hashPassword, verifyPassword, passwordProblem, fakeVerify } from "./password";
import type {
  Bootstrap,
  ClassInput,
  LetterInput,
  MemoryInput,
  MemoryPatch,
  PrefsPatch,
  ProfilePatch,
  ReportInput,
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
  avatar: string | null;
  password_hash?: string | null;
  password_salt?: string | null;
  email_verified_at?: string | null;
  created_at?: string | null;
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
  is_sample?: number | null;
  invite_expires_at?: string | null;
  invite_revoked_at?: string | null;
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
  avatar: r.avatar ?? null,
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
  isSample: r.is_sample === 1,
  ...(r.invite_expires_at ? { inviteExpiresAt: r.invite_expires_at } : {}),
  ...(r.invite_revoked_at ? { inviteRevokedAt: r.invite_revoked_at } : {}),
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

export async function bootstrap(userId: string | null, signedIn: boolean): Promise<Bootstrap> {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const [meRow, prefRow] = userId
    ? await Promise.all([
        db.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first<UserRow>(),
        db.prepare("SELECT * FROM prefs WHERE user_id = ?").bind(userId).first<PrefsRow>(),
      ])
    : [null, null];

  /**
   * Two kinds of book end up in the payload: the ones this person belongs to,
   * and the read-only sample book that anybody may browse. Nothing else — a
   * visitor never sees another class's pages.
   */
  const classRows = userId
    ? await db
        .prepare(
          `SELECT c.* FROM classes c
           WHERE c.is_sample = 1
              OR EXISTS (SELECT 1 FROM memberships m WHERE m.class_id = c.id AND m.user_id = ?)
           ORDER BY c.created_at ASC`,
        )
        .bind(userId)
        .all<ClassRow>()
    : await db
        .prepare("SELECT * FROM classes WHERE is_sample = 1 ORDER BY created_at ASC")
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
           WHERE m.class_id IN (${inClause}) AND s.hidden = 0`,
        )
        .bind(...classIds)
        .all<StoryRow>(),
      db
        .prepare(
          `SELECT c.* FROM comments c
           JOIN memories m ON m.id = c.memory_id
           WHERE m.class_id IN (${inClause}) AND c.hidden = 0`,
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

  const letterRows = userId
    ? await db
        .prepare("SELECT * FROM letters WHERE to_id = ? OR from_id = ? ORDER BY open_at ASC")
        .bind(userId, userId)
        .all<LetterRow>()
    : { results: [] as LetterRow[] };

  const now = today();
  letters = letterRows.results
    .filter((row) => {
      const mine = row.from_id === userId;
      const unlocked = row.open_at.slice(0, 10) <= now;
      if (mine) return true;
      // A withdrawn letter must never reach the recipient, not even as data.
      if (row.revoked_at) return false;
      // "Tell them a letter is waiting" controls the sealed-envelope notice.
      if (!unlocked && row.tell_recipient !== 1) return false;
      return true;
    })
    .map((row) => {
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
    currentUserId: userId ?? "",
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
    account:
      userId && meRow
        ? {
            email: meRow.email,
            createdAt: meRow.created_at ?? meRow.joined_at,
            emailVerified: Boolean(meRow.email_verified_at),
            sessionCount: await countSessions(db, userId),
          }
        : null,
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

const SAMPLE_LOCKED =
  "This is the sample yearbook — it stays read-only so everyone sees the same pages. Create your own class to start writing.";

/**
 * Every write goes through here. It answers three questions at once: does the
 * class exist, is the caller a member, and is the class writable at all (the
 * sample book never is).
 */
async function classGuard(db: D1Database, userId: string, classId: string) {
  const row = await db
    .prepare(
      `SELECT c.is_sample, m.role
         FROM classes c
         LEFT JOIN memberships m ON m.class_id = c.id AND m.user_id = ?
        WHERE c.id = ?`,
    )
    .bind(userId, classId)
    .first<{ is_sample: number; role: string | null }>();

  if (!row) throw new Error("That class no longer exists.");
  if (row.is_sample === 1) throw new Error(SAMPLE_LOCKED);
  if (!row.role) throw new Error("You're not a member of this class.");
  return row.role === "owner" ? ("owner" as const) : ("member" as const);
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
  await assertSchema(db);
  const classId = await classIdOfMemory(db, memoryId);
  await classGuard(db, userId, classId);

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

export async function updateStory(userId: string, storyId: string, text: string, photos: string[]) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const row = await db
    .prepare("SELECT author_id, memory_id FROM stories WHERE id = ?")
    .bind(storyId)
    .first<{ author_id: string; memory_id: string }>();
  if (!row) throw new Error("That story no longer exists.");
  if (row.author_id !== userId) throw new Error("You can only edit your own paragraph.");

  const classId = await classIdOfMemory(db, row.memory_id);
  await classGuard(db, userId, classId);

  const trimmed = text.trim();
  if (!trimmed) throw new Error("Write a few sentences first.");
  if (trimmed.length > 4000) throw new Error("That paragraph is too long (4000 characters max).");

  const storyPhotos = photos.slice(0, 3).map((src) => ({ src, alt: "Photo added with this story" }));

  await db
    .prepare("UPDATE stories SET text = ?, photos = ? WHERE id = ?")
    .bind(trimmed, JSON.stringify(storyPhotos), storyId)
    .run();
  await db
    .prepare("UPDATE memories SET updated_at = ? WHERE id = ?")
    .bind(today(), row.memory_id)
    .run();
}

export async function deleteStory(userId: string, storyId: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const row = await db
    .prepare("SELECT author_id, memory_id FROM stories WHERE id = ?")
    .bind(storyId)
    .first<{ author_id: string; memory_id: string }>();
  if (!row) return;
  if (row.author_id !== userId) throw new Error("You can only delete your own paragraph.");

  const classId = await classIdOfMemory(db, row.memory_id);
  await classGuard(db, userId, classId);

  await db.prepare("DELETE FROM stories WHERE id = ?").bind(storyId).run();
  await db
    .prepare("UPDATE memories SET updated_at = ? WHERE id = ?")
    .bind(today(), row.memory_id)
    .run();
}

export async function addComment(userId: string, memoryId: string, text: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  const classId = await classIdOfMemory(db, memoryId);
  await classGuard(db, userId, classId);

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
  await assertSchema(db);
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
  await assertSchema(db);
  await classGuard(db, userId, input.classId);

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
  await assertSchema(db);
  const row = await db
    .prepare("SELECT class_id, created_by FROM memories WHERE id = ?")
    .bind(memoryId)
    .first<{ class_id: string; created_by: string }>();
  if (!row) throw new Error("That memory no longer exists.");

  const role = await classGuard(db, userId, row.class_id);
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

/** How long an invite link stays usable before the owner has to send a new one. */
const INVITE_DAYS = 90;

const addDays = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export async function createClass(userId: string, input: ClassInput) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const school = input.school.trim();
  if (!school) throw new Error("Add the school name.");
  if (!Number.isFinite(input.classOf) || input.classOf < 1950 || input.classOf > 2100) {
    throw new Error("Enter a graduation year between 1950 and 2100.");
  }

  const id = uid("class");
  const token = uid("invite");
  const now = today();
  const expiresAt = addDays(INVITE_DAYS);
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
    inviteExpiresAt: expiresAt,
  };

  await db.batch([
    db
      .prepare(
        `INSERT INTO classes (id, title, school, class_of, cover, privacy, invite_token, created_by, created_at, chapters, invite_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        expiresAt,
      ),
    db
      .prepare(
        "INSERT INTO memberships (id, class_id, user_id, joined_at, role) VALUES (?, ?, ?, ?, 'owner')",
      )
      .bind(uid("ms"), id, userId, now),
  ]);

  return { id, inviteToken: token, inviteExpiresAt: expiresAt };
}

/**
 * Minimal, token-gated view of a class so an invitee can see what they were
 * invited to *before* joining. Only fields that are already on the invite card
 * are exposed, and only while the link is still valid.
 */
export async function invitePreview(token: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const norm = token.trim().split("/").filter(Boolean).pop() ?? "";
  if (!norm) return null;

  const row = await db
    .prepare(
      `SELECT id, title, school, class_of, cover, is_sample,
              invite_expires_at, invite_revoked_at
         FROM classes WHERE invite_token = ?`,
    )
    .bind(norm)
    .first<{
      id: string;
      title: string;
      school: string;
      class_of: number;
      cover: string;
      is_sample: number;
      invite_expires_at: string | null;
      invite_revoked_at: string | null;
    }>();

  if (!row || row.is_sample === 1) return null;
  if (row.invite_revoked_at) return null;
  if (row.invite_expires_at && row.invite_expires_at < today()) return null;

  const [members, memories] = await Promise.all([
    db
      .prepare("SELECT COUNT(*) AS n FROM memberships WHERE class_id = ?")
      .bind(row.id)
      .first<{ n: number }>(),
    db.prepare("SELECT COUNT(*) AS n FROM memories WHERE class_id = ?").bind(row.id).first<{ n: number }>(),
  ]);

  return {
    classId: row.id,
    title: row.title,
    school: row.school,
    classOf: row.class_of,
    cover: row.cover,
    memberCount: members?.n ?? 0,
    memoryCount: memories?.n ?? 0,
    ...(row.invite_expires_at ? { expiresAt: row.invite_expires_at } : {}),
  };
}

/**
 * Joining is only possible with the invite token — never with the class id,
 * which appears in every URL. Expired and revoked links are refused, and the
 * sample book can't be joined at all.
 */
export async function joinClass(userId: string, token: string) {  const { DB: db } = getBindings();
  await assertSchema(db);

  const norm = token.trim().split("/").filter(Boolean).pop() ?? "";
  if (!norm) throw new Error("That invite link doesn't match a class.");

  const row = await db
    .prepare(
      `SELECT id, is_sample, invite_expires_at, invite_revoked_at
         FROM classes WHERE invite_token = ?`,
    )
    .bind(norm)
    .first<{
      id: string;
      is_sample: number;
      invite_expires_at: string | null;
      invite_revoked_at: string | null;
    }>();

  if (!row) throw new Error("That invite link doesn't match a class.");
  if (row.is_sample === 1) throw new Error(SAMPLE_LOCKED);
  if (row.invite_revoked_at) throw new Error("The class owner cancelled this invite link.");
  if (row.invite_expires_at && row.invite_expires_at < today()) {
    throw new Error("This invite link expired. Ask the class owner for a new one.");
  }

  await db
    .prepare(
      "INSERT OR IGNORE INTO memberships (id, class_id, user_id, joined_at, role) VALUES (?, ?, ?, ?, 'member')",
    )
    .bind(uid("ms"), row.id, userId, today())
    .run();

  return row.id;
}

/** Owner-only: issue a fresh link (new token, new 90-day window). */
export async function rotateInvite(userId: string, classId: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  const role = await classGuard(db, userId, classId);
  if (role !== "owner") throw new Error("Only the class owner can change the invite link.");

  const token = uid("invite");
  const expiresAt = addDays(INVITE_DAYS);
  await db
    .prepare(
      "UPDATE classes SET invite_token = ?, invite_expires_at = ?, invite_revoked_at = NULL WHERE id = ?",
    )
    .bind(token, expiresAt, classId)
    .run();
  return { inviteToken: token, inviteExpiresAt: expiresAt };
}

/** Owner-only: kill the current link without issuing a new one. */
export async function revokeInvite(userId: string, classId: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  const role = await classGuard(db, userId, classId);
  if (role !== "owner") throw new Error("Only the class owner can change the invite link.");
  await db
    .prepare("UPDATE classes SET invite_revoked_at = ? WHERE id = ?")
    .bind(today(), classId)
    .run();
}

export async function updateProfile(userId: string, patch: ProfilePatch) {
  const { DB: db } = getBindings();
  await assertSchema(db);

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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LETTER_YEARS = 50;

/**
 * `open_at` is a UTC calendar day. A plain `<= today()` string comparison lets
 * malformed values through and would create a letter that can never unlock, so
 * validate the shape, the real calendar date and a sane upper bound here.
 */
function futureOpenAt(raw: string): string {
  const value = raw.trim();
  if (!ISO_DATE_RE.test(value)) throw new Error("Pick a valid opening date.");
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error("Pick a valid opening date.");
  }
  if (value <= today()) throw new Error("Pick a date in the future.");
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() + MAX_LETTER_YEARS);
  if (value > limit.toISOString().slice(0, 10)) {
    throw new Error(`Pick an opening date within the next ${MAX_LETTER_YEARS} years.`);
  }
  return value;
}

export async function createLetter(userId: string, input: LetterInput) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  await classGuard(db, userId, input.classId);

  const recipient = await membershipOf(db, input.toId, input.classId);
  if (!recipient) throw new Error("That classmate isn't in this class.");

  const body = input.body.trim();
  if (body.length < 10) throw new Error("Write at least a couple of sentences.");
  const openAt = futureOpenAt(input.openAt);

  const id = uid("letter");
  await db
    .prepare(
      `INSERT INTO letters (id, class_id, from_id, to_id, body, created_at, open_at, tell_recipient)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.classId, userId, input.toId, body, today(), openAt, input.tellRecipient ? 1 : 0)
    .run();
  return id;
}

export async function updateLetter(userId: string, id: string, patch: { body: string; openAt: string; tellRecipient: boolean }) {
  const { DB: db } = getBindings();
  await assertSchema(db);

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
  const openAt = futureOpenAt(patch.openAt);

  await db
    .prepare("UPDATE letters SET body = ?, open_at = ?, tell_recipient = ? WHERE id = ?")
    .bind(body, openAt, patch.tellRecipient ? 1 : 0, id)
    .run();
}

export async function revokeLetter(userId: string, id: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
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
  await assertSchema(db);
  await db
    .prepare(
      "UPDATE letters SET read_at = ? WHERE id = ? AND to_id = ? AND revoked_at IS NULL",
    )
    .bind(today(), id, userId)
    .run();
}

/**
 * Returns a letter body. Sealed letters stay sealed against the real clock —
 * authors can read their own words, recipients only once `open_at` has passed.
 */
export async function openLetter(userId: string, id: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  const row = await db
    .prepare("SELECT * FROM letters WHERE id = ? AND (to_id = ? OR from_id = ?)")
    .bind(id, userId, userId)
    .first<LetterRow>();
  if (!row) throw new Error("That letter isn't in your box.");
  if (row.revoked_at) throw new Error("This letter was withdrawn.");

  const unlocked = row.open_at.slice(0, 10) <= today();
  if (!unlocked && row.from_id !== userId) {
    throw new Error("This letter is still sealed.");
  }

  if (row.to_id === userId && !row.read_at) {
    await db.prepare("UPDATE letters SET read_at = ? WHERE id = ?").bind(today(), id).run();
  }
  return { body: row.body, openAt: row.open_at };
}

export async function updatePrefs(userId: string, patch: PrefsPatch) {
  const { DB: db } = getBindings();
  await assertSchema(db);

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: string) {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    throw new Error("Enter a valid email address.");
  }
  return email;
}

const randomTone = () => Math.floor(Math.random() * 5) + 1;

export async function signUp(email: string, password: string, name?: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const normalized = normalizeEmail(email);
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);

  const existing = await db
    .prepare("SELECT id, password_hash FROM users WHERE email = ?")
    .bind(normalized)
    .first<{ id: string; password_hash: string | null }>();

  if (existing) {
    if (!existing.password_hash) {
      throw new Error("That address belongs to a sample profile. Please use a different email.");
    }
    throw new Error("An account with this email already exists. Sign in instead.");
  }

  const { hash, salt } = await hashPassword(password);
  const id = uid("user");
  const display = (name?.trim() || normalized.split("@")[0] || "Classmate").slice(0, 60);
  const stamp = new Date().toISOString();

  await db.batch([
    db
      .prepare(
        `INSERT INTO users
           (id, email, name, tone, headline, bio, city, joined_at, show_in_directory,
            password_hash, password_salt, created_at)
         VALUES (?, ?, ?, ?, '', '', '', ?, 1, ?, ?, ?)`,
      )
      .bind(id, normalized, display, randomTone(), today(), hash, salt, stamp),
    db.prepare("INSERT OR IGNORE INTO prefs (user_id, show_in_directory) VALUES (?, 1)").bind(id),
  ]);

  await startSession(db, id);
  return { userId: id, name: display };
}

export async function signIn(email: string, password: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const normalized = normalizeEmail(email);

  const row = await db.prepare("SELECT * FROM users WHERE email = ?").bind(normalized).first<UserRow>();

  if (!row) {
    await fakeVerify(password);
    throw new Error("Email or password is incorrect.");
  }
  if (!row.password_hash) {
    throw new Error("That profile has no password yet. Create a new account with a different email.");
  }

  const ok = await verifyPassword(password, row.password_hash, row.password_salt ?? null);
  if (!ok) throw new Error("Email or password is incorrect.");

  await startSession(db, row.id);
  return { userId: row.id, name: row.name };
}

/**
 * OAuth sign-in / sign-up. Looks up an existing linked identity, links to an
 * existing password account by email (Google only), or creates a new user.
 */
export async function signInWithOAuth(
  provider: string,
  providerId: string,
  email: string | null,
  nickname: string,
  avatar: string | null,
) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  // 1. Existing OAuth identity?
  const identity = await db
    .prepare("SELECT user_id FROM oauth_identities WHERE provider = ? AND provider_id = ?")
    .bind(provider, providerId)
    .first<{ user_id: string }>();

  if (identity) {
    // Refresh avatar if provided
    if (avatar) {
      await db.prepare("UPDATE users SET avatar = ? WHERE id = ?").bind(avatar, identity.user_id).run();
    }
    const user = await db.prepare("SELECT name FROM users WHERE id = ?").bind(identity.user_id).first<{ name: string }>();
    return { userId: identity.user_id, name: user?.name ?? nickname };
  }

  // 2. Google with matching email → link to existing account
  if (provider === "google" && email) {
    const normalized = email.trim().toLowerCase();
    const existing = await db
      .prepare("SELECT id, name FROM users WHERE email = ?")
      .bind(normalized)
      .first<{ id: string; name: string }>();

    if (existing) {
      await db
        .prepare(
          "INSERT INTO oauth_identities (provider, provider_id, user_id, email, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(provider, providerId, existing.id, normalized, avatar, new Date().toISOString())
        .run();
      if (avatar) {
        await db.prepare("UPDATE users SET avatar = ? WHERE id = ?").bind(avatar, existing.id).run();
      }
      return { userId: existing.id, name: existing.name };
    }
  }

  // 3. Create new user
  const id = uid("user");
  const display = nickname.trim().slice(0, 60) || "Classmate";
  const stamp = new Date().toISOString();
  // Twitter does not provide email; generate a unique placeholder.
  const userEmail = email || `${provider}_${providerId.slice(0, 16)}@oauth.local`;

  await db.batch([
    db
      .prepare(
        `INSERT INTO users
           (id, email, name, tone, headline, bio, city, joined_at, show_in_directory,
            password_hash, password_salt, created_at, avatar)
         VALUES (?, ?, ?, ?, '', '', '', ?, 1, NULL, NULL, ?, ?)`,
      )
      .bind(id, userEmail, display, randomTone(), today(), stamp, avatar),
    db.prepare("INSERT OR IGNORE INTO prefs (user_id, show_in_directory) VALUES (?, 1)").bind(id),
    db
      .prepare(
        "INSERT INTO oauth_identities (provider, provider_id, user_id, email, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(provider, providerId, id, email, avatar, stamp),
  ]);

  return { userId: id, name: display };
}

/** Signs out every device, including this one. */
export async function signOutEverywhere(userId: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  await endAllSessions(db, userId);
}

/* ------------------------------------------------------------------ */
/* reporting                                                           */
/* ------------------------------------------------------------------ */

const REPORT_REASONS = new Set(["harassment", "private-info", "not-class", "spam", "other"]);
const HIDE_AFTER_REPORTS = 3;

/**
 * Content reports. Three distinct classmates reporting the same story or
 * comment hides it from the book immediately; the row stays in D1 so nothing is
 * destroyed before a human looks at it.
 */
export async function reportContent(userId: string, input: ReportInput) {
  const { DB: db } = getBindings();
  await assertSchema(db);
  await consumeRateLimit(db, `report:${userId}`, 20, 24 * 60 * 60);

  if (!REPORT_REASONS.has(input.reason)) throw new Error("Pick a reason for the report.");
  const note = (input.note ?? "").trim().slice(0, 500);

  let classId: string | null = null;
  let authorId: string | null = null;

  if (input.targetType === "story") {
    const row = await db
      .prepare(
        "SELECT s.author_id, m.class_id FROM stories s JOIN memories m ON m.id = s.memory_id WHERE s.id = ?",
      )
      .bind(input.targetId)
      .first<{ author_id: string; class_id: string }>();
    classId = row?.class_id ?? null;
    authorId = row?.author_id ?? null;
  } else if (input.targetType === "comment") {
    const row = await db
      .prepare(
        "SELECT c.author_id, m.class_id FROM comments c JOIN memories m ON m.id = c.memory_id WHERE c.id = ?",
      )
      .bind(input.targetId)
      .first<{ author_id: string; class_id: string }>();
    classId = row?.class_id ?? null;
    authorId = row?.author_id ?? null;
  } else if (input.targetType === "memory") {
    const row = await db
      .prepare("SELECT created_by, class_id FROM memories WHERE id = ?")
      .bind(input.targetId)
      .first<{ created_by: string; class_id: string }>();
    classId = row?.class_id ?? null;
    authorId = row?.created_by ?? null;
  } else {
    const row = await db
      .prepare(
        `SELECT u.id FROM users u
          JOIN memberships m ON m.user_id = u.id
          JOIN classes c ON c.id = m.class_id
         WHERE u.id = ? AND c.is_sample = 0 LIMIT 1`,
      )
      .bind(input.targetId)
      .first<{ id: string }>();
    authorId = row?.id ?? null;
    classId = row?.id ? null : null;
    if (!authorId) throw new Error("That person isn't in any of your classes.");
  }

  if (!classId) {
    if (input.targetType === "member" && authorId) {
      throw new Error("Profile reports need a class context. Report a post from that class instead.");
    }
    throw new Error("That content no longer exists.");
  }

  const sample = await db
    .prepare("SELECT is_sample FROM classes WHERE id = ?")
    .bind(classId)
    .first<{ is_sample: number }>();
  if (sample?.is_sample === 1) {
    throw new Error("The sample yearbook is fictional — there's nothing to report.");
  }

  await classGuard(db, userId, classId);
  if (authorId === userId) throw new Error("You can't report your own post.");

  const duplicate = await db
    .prepare(
      `SELECT id FROM reports
        WHERE reporter_id = ? AND target_type = ? AND target_id = ? AND status = 'open'`,
    )
    .bind(userId, input.targetType, input.targetId)
    .first<{ id: string }>();
  if (duplicate) throw new Error("You already reported this — it's with the class owner.");

  await db
    .prepare(
      `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
    )
    .bind(
      uid("report"),
      userId,
      input.targetType,
      input.targetId,
      input.reason,
      note || null,
      new Date().toISOString(),
    )
    .run();

  const tally = await db
    .prepare(
      `SELECT COUNT(DISTINCT reporter_id) AS n FROM reports
        WHERE target_type = ? AND target_id = ? AND status = 'open'`,
    )
    .bind(input.targetType, input.targetId)
    .first<{ n: number }>();
  const reports = tally?.n ?? 0;

  let hidden = false;
  if (reports >= HIDE_AFTER_REPORTS) {
    if (input.targetType === "story") {
      await db.prepare("UPDATE stories SET hidden = 1 WHERE id = ?").bind(input.targetId).run();
      hidden = true;
    } else if (input.targetType === "comment") {
      await db.prepare("UPDATE comments SET hidden = 1 WHERE id = ?").bind(input.targetId).run();
      hidden = true;
    }
  }

  return { reports, hidden };
}
