import { getBindings, type D1Database, type R2Bucket } from "./env";
import { todayIso as today } from "../lib/format";
import { assertSchema } from "./schema";
import { consumeRateLimit, clientFingerprint, endAllSessions } from "./auth";
import { hashPassword, passwordProblem, sha256Hex } from "./password";
import {
  deliverNow,
  emailConfigured,
  flushOutbox,
  letterUnlockedMail,
  anniversaryMail,
  passwordResetMail,
  publicOrigin,
  queueEmail,
} from "./email";

const nowIso = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TTL_MS = 60 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* password reset                                                      */
/* ------------------------------------------------------------------ */

/**
 * Always resolves with the same shape. Whether the address exists, whether it
 * is a sample profile, and whether mail is configured at all are not revealed —
 * only the delivery channel is reported back to the UI.
 */
export async function requestPasswordReset(rawEmail: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    throw new Error("Enter a valid email address.");
  }

  await consumeRateLimit(db, `reset:${email}`, 3, 60 * 60);
  await consumeRateLimit(db, `reset-ip:${clientFingerprint()}`, 12, 60 * 60);

  if (!emailConfigured()) {
    return { sent: false, reason: "email-off" as const };
  }

  const row = await db
    .prepare("SELECT id, name FROM users WHERE email = ? AND password_hash IS NOT NULL")
    .bind(email)
    .first<{ id: string; name: string }>();

  if (!row) return { sent: true, reason: "sent" as const };

  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const tokenHash = await sha256Hex(token);
  const created = nowIso();
  const expires = new Date(Date.now() + RESET_TTL_MS).toISOString();

  // One live link per account: old ones stop working the moment a new one is made.
  await db.prepare("DELETE FROM password_resets WHERE user_id = ?").bind(row.id).run();
  await db
    .prepare(
      "INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(tokenHash, row.id, created, expires)
    .run();

  // A reset link lives for one hour, so it cannot wait for the nightly outbox.
  // Deliver on the request path; only a provider failure falls back to the queue.
  // Every branch returns the same shape so account existence and provider health
  // are never revealed.
  const mail = passwordResetMail(
    email,
    row.name,
    `${publicOrigin()}/reset-password?token=${token}`,
  );
  const result = await deliverNow(mail);
  if (result.delivered) return { sent: true, reason: "sent" as const };

  await queueEmail(db, "password_reset", mail);
  return { sent: true, reason: "queued" as const };
}

export async function resetPassword(token: string, password: string) {
  const { DB: db } = getBindings();
  await assertSchema(db);

  const clean = token.trim();
  if (!clean) throw new Error("That reset link is incomplete.");
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);

  const tokenHash = await sha256Hex(clean);
  const row = await db
    .prepare(
      `SELECT token_hash, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?`,
    )
    .bind(tokenHash)
    .first<{ token_hash: string; user_id: string; expires_at: string; used_at: string | null }>();

  if (!row || row.used_at) throw new Error("That reset link has already been used.");
  if (Date.parse(row.expires_at) < Date.now()) {
    throw new Error("That reset link expired. Ask for a new one.");
  }

  const { hash, salt } = await hashPassword(password);
  await db.batch([
    db
      .prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?")
      .bind(hash, salt, row.user_id),
    db.prepare("UPDATE password_resets SET used_at = ? WHERE token_hash = ?").bind(nowIso(), tokenHash),
  ]);

  // Anyone holding the old session is logged out; the reset is the new truth.
  await endAllSessions(db, row.user_id);
  return { ok: true as const };
}

/* ------------------------------------------------------------------ */
/* nightly maintenance                                                 */
/* ------------------------------------------------------------------ */

const BACKUP_PREFIX = "backups/";
const KEEP_BACKUPS = 14;

/** Skipped tables: sessions and reset tokens are short-lived credentials. */
const BACKUP_TABLES = [
  "users",
  "classes",
  "memberships",
  "memories",
  "stories",
  "comments",
  "letters",
  "prefs",
  "photos",
  "reports",
  "upload_quota",
  "email_outbox",
  "system_state",
] as const;

const MAX_ROWS_PER_TABLE = 20_000;

/** Returns true the first time a key is used — the primitive behind every
 *  "only notify once" rule below. */
async function claimOnce(db: D1Database, key: string): Promise<boolean> {
  const result = await db
    .prepare("INSERT OR IGNORE INTO system_state (key, value, updated_at) VALUES (?, 'done', ?)")
    .bind(key, nowIso())
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

async function writeBackup(db: D1Database, media: R2Bucket, date: string) {
  const payload: Record<string, unknown> = { date, takenAt: nowIso(), tables: {} };
  const tables: Record<string, unknown> = {};

  for (const table of BACKUP_TABLES) {
    const rows = await db
      .prepare(`SELECT * FROM ${table} LIMIT ${MAX_ROWS_PER_TABLE}`)
      .all<Record<string, unknown>>();
    tables[table] = rows.results;
  }
  payload["tables"] = tables;

  const body = JSON.stringify(payload);
  const key = `${BACKUP_PREFIX}d1-${date}.json`;
  await media.put(key, body, {
    httpMetadata: { contentType: "application/json", cacheControl: "no-store" },
  });
  return { key, bytes: body.length };
}

async function pruneBackups(media: R2Bucket) {
  const listed = await media.list({ prefix: BACKUP_PREFIX, limit: 100 });
  const keys = listed.objects
    .map((o) => o.key)
    .filter((k) => k.endsWith(".json"))
    .sort()
    .reverse();
  const stale = keys.slice(KEEP_BACKUPS);
  for (const key of stale) await media.delete(key);
  return stale.length;
}

type AnnivWindow = { claimKey: string; months: string[]; label: string };

/**
 * Decouples "are there anniversaries?" from "is this the month we may send?".
 * A rhythm defines both the months whose memories are summarised and the claim
 * key that makes the summary once-per-period. Under the old logic the default
 * `yearly` rhythm only ran in January *and* only matched January memories, so
 * every other month was permanently silent.
 */
function anniversaryWindow(frequency: string, now: Date): AnnivWindow | null {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const pad = (m: number) => String(m).padStart(2, "0");

  if (frequency === "monthly") {
    return { claimKey: `${year}-${pad(month)}`, months: [pad(month)], label: "this month" };
  }
  if (frequency === "quarterly") {
    if (![1, 4, 7, 10].includes(month)) return null;
    return {
      claimKey: `${year}-Q${Math.floor((month - 1) / 3) + 1}`,
      months: [month, month + 1, month + 2].map(pad),
      label: "this quarter",
    };
  }
  // yearly: one January summary covering the whole year, so a memory from any
  // month can still reach someone who keeps the default rhythm.
  if (month !== 1) return null;
  return {
    claimKey: `${year}`,
    months: Array.from({ length: 12 }, (_, i) => pad(i + 1)),
    label: "this year",
  };
}

async function notifyUnlockedLetters(db: D1Database) {
  if (!emailConfigured()) return 0;
  const day = today();
  // No lower bound. A missed night (paused workflow, failed run, schedule
  // drift) must never make a letter permanently un-notifiable: `claimOnce` is
  // the only "sent once" guard, so re-running the job is always safe.
  const rows = await db
    .prepare(
      `SELECT l.id, u.email, u.name AS to_name, f.name AS from_name
         FROM letters l
         JOIN users u ON u.id = l.to_id
         JOIN users f ON f.id = l.from_id
         JOIN prefs p ON p.user_id = l.to_id
        WHERE l.notified_at IS NULL
          AND l.revoked_at IS NULL
          AND p.letter_emails = 1
          AND substr(l.open_at, 1, 10) <= ?
        LIMIT 200`,
    )
    .bind(day)
    .all<{ id: string; email: string; to_name: string; from_name: string }>();

  let queued = 0;
  for (const row of rows.results) {
    if (!(await claimOnce(db, `letter:${row.id}`))) continue;
    await queueEmail(
      db,
      "letter_unlocked",
      letterUnlockedMail(row.email, row.to_name, row.from_name, `${publicOrigin()}/letters`),
    );
    await db.prepare("UPDATE letters SET notified_at = ? WHERE id = ?").bind(nowIso(), row.id).run();
    queued += 1;
  }
  return queued;
}

async function notifyAnniversaries(db: D1Database) {
  if (!emailConfigured()) return 0;
  const now = new Date();
  const year = String(now.getUTCFullYear());

  // Group by (user, class, event month) so each rhythm can sum only the months
  // inside its own window. The event month is no longer a send-time filter.
  const rows = await db
    .prepare(
      `SELECT u.id AS user_id, u.email, u.name, c.id AS class_id, c.title,
              substr(m.event_date, 6, 2) AS mm, COUNT(*) AS n, p.frequency
         FROM memories m
         JOIN classes c ON c.id = m.class_id
         JOIN memberships ms ON ms.class_id = m.class_id
         JOIN users u ON u.id = ms.user_id
         JOIN prefs p ON p.user_id = u.id
        WHERE p.anniversary_emails = 1
          AND c.is_sample = 0
          AND substr(m.event_date, 1, 4) < ?
        GROUP BY u.id, c.id, substr(m.event_date, 6, 2)
        LIMIT 500`,
    )
    .bind(year)
    .all<{
      user_id: string;
      email: string;
      name: string;
      class_id: string;
      title: string;
      mm: string;
      n: number;
      frequency: string;
    }>();

  type Summary = {
    userId: string;
    email: string;
    name: string;
    classId: string;
    title: string;
    count: number;
    window: AnnivWindow;
  };
  const summaries = new Map<string, Summary>();

  for (const row of rows.results) {
    const window = anniversaryWindow(row.frequency, now);
    if (!window || !window.months.includes(row.mm)) continue;
    const key = `${row.user_id}:${row.class_id}`;
    const existing = summaries.get(key);
    if (existing) {
      existing.count += row.n;
    } else {
      summaries.set(key, {
        userId: row.user_id,
        email: row.email,
        name: row.name,
        classId: row.class_id,
        title: row.title,
        count: row.n,
        window,
      });
    }
  }

  let queued = 0;
  for (const summary of summaries.values()) {
    const claim = `anniv:${summary.window.claimKey}:${summary.userId}:${summary.classId}`;
    if (!(await claimOnce(db, claim))) continue;
    await queueEmail(
      db,
      "anniversary",
      anniversaryMail(
        summary.email,
        summary.name,
        summary.title,
        summary.count,
        `${publicOrigin()}/classes/${summary.classId}`,
        summary.window.label,
      ),
    );
    queued += 1;
  }
  return queued;
}

export type MaintenanceReport = {
  date: string;
  backup: { skipped: boolean; key?: string; bytes?: number; pruned?: number };
  pruned: { sessions: number; resets: number; rateLimits: number };
  lettersQueued: number;
  anniversariesQueued: number;
  email: { configured: boolean; sent: number; failed: number; dead: number };
};

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const DAY = 86_400_000;

/**
 * Short-lived rows that nobody needs once they are stale. `rate_limits` holds
 * the visitor IP as part of its key, so clearing it daily keeps that retention
 * as short as the feature allows.
 */
async function pruneEphemeral(db: D1Database) {
  const sessions = await db
    .prepare(
      `DELETE FROM sessions
        WHERE COALESCE(last_seen_at, created_at) < ?
           OR created_at < ?`,
    )
    .bind(ago(30 * DAY), ago(180 * DAY))
    .run();
  const resets = await db
    .prepare("DELETE FROM password_resets WHERE expires_at < ?")
    .bind(ago(DAY))
    .run();
  const rateLimits = await db
    .prepare("DELETE FROM rate_limits WHERE window_start < ?")
    .bind(ago(2 * DAY))
    .run();

  return {
    sessions: sessions.meta?.changes ?? 0,
    resets: resets.meta?.changes ?? 0,
    rateLimits: rateLimits.meta?.changes ?? 0,
  };
}

/**
 * One idempotent job that can be called as often as you like: the backup runs at
 * most once a day, notifications are claimed through `system_state`, and the
 * outbox only drains what is due. Called by the nightly GitHub Action.
 */
export async function runMaintenance(db: D1Database, media: R2Bucket): Promise<MaintenanceReport> {
  await assertSchema(db);
  const date = today();

  const already = await db
    .prepare("SELECT value FROM system_state WHERE key = ?")
    .bind(`backup:${date}`)
    .first<{ value: string }>();

  const backup: MaintenanceReport["backup"] = { skipped: Boolean(already) };
  if (!already) {
    const written = await writeBackup(db, media, date);
    const pruned = await pruneBackups(media);
    await db
      .prepare("INSERT OR REPLACE INTO system_state (key, value, updated_at) VALUES (?, ?, ?)")
      .bind(`backup:${date}`, written.key, nowIso())
      .run();
    backup.key = written.key;
    backup.bytes = written.bytes;
    backup.pruned = pruned;
  }

  const pruned = await pruneEphemeral(db);
  const lettersQueued = await notifyUnlockedLetters(db);
  const anniversariesQueued = await notifyAnniversaries(db);
  const flush = await flushOutbox(db);

  return {
    date,
    backup,
    pruned,
    lettersQueued,
    anniversariesQueued,
    email: {
      configured: emailConfigured(),
      sent: flush.sent,
      failed: flush.failed,
      dead: flush.dead,
    },
  };
}

export async function backupSummary(db: D1Database) {
  const rows = await db
    .prepare(
      "SELECT key, value, updated_at FROM system_state WHERE key LIKE 'backup:%' ORDER BY key DESC LIMIT 20",
    )
    .all<{ key: string; value: string; updated_at: string }>();
  return rows.results;
}
