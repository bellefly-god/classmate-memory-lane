import {
  getCookie,
  setCookie,
  getRequestUrl,
  getRequestHeader,
} from "@tanstack/react-start/server";
import type { D1Database } from "./env";

export const SESSION_COOKIE = "oy_session";

/** Sessions slide: the cookie is refreshed whenever it is used after this age. */
const SESSION_DAYS = 30;
const MAX_AGE = 60 * 60 * 24 * SESSION_DAYS;
const RENEW_AFTER_MS = 1000 * 60 * 60 * 24;
/** Hard cap: a session can never outlive this, however active it is. */
const ABSOLUTE_DAYS = 180;

export type Viewer = {
  /** `null` for a visitor who has not signed in. */
  userId: string | null;
  signedIn: boolean;
};

export const ANONYMOUS: Viewer = { userId: null, signedIn: false };

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function cookieOptions(maxAge = MAX_AGE) {
  let secure = true;
  try {
    secure = getRequestUrl().protocol === "https:";
  } catch {
    secure = false;
  }
  return { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge, secure };
}

export function sessionCookieHeader(token: string, maxAge = MAX_AGE): string {
  const opts = cookieOptions(maxAge);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    `Path=${opts.path}`,
    `HttpOnly`,
    `SameSite=${opts.sameSite}`,
    `Max-Age=${opts.maxAge}`,
  ];
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}

export function clientFingerprint(): string {
  return (
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

export function requestUserAgent(): string {
  return (getRequestHeader("user-agent") ?? "").slice(0, 200);
}

/**
 * Reads the session cookie. A visitor without a valid, unexpired session is
 * anonymous — nothing is created on their behalf, which is what keeps one
 * visitor's writing out of another visitor's book.
 */
export async function resolveViewer(db: D1Database): Promise<Viewer> {
  const token = getCookie(SESSION_COOKIE);
  if (!token) return ANONYMOUS;

  const row = await db
    .prepare("SELECT user_id, created_at, last_seen_at FROM sessions WHERE token = ?")
    .bind(token)
    .first<{ user_id: string; created_at: string; last_seen_at: string | null }>();

  if (!row?.user_id) {
    clearSessionCookie();
    return ANONYMOUS;
  }

  const created = Date.parse(row.created_at);
  const lastSeen = row.last_seen_at ? Date.parse(row.last_seen_at) : created;

  // Two clocks: 30 idle days, and a 180-day ceiling from the first sign-in.
  const idleDead = !Number.isFinite(lastSeen) || Date.now() - lastSeen > MAX_AGE * 1000;
  const tooOld = !Number.isFinite(created) || Date.now() - created > ABSOLUTE_DAYS * 86400 * 1000;

  if (idleDead || tooOld) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
    clearSessionCookie();
    return ANONYMOUS;
  }

  const seen = row.last_seen_at ? Date.parse(row.last_seen_at) : 0;
  if (!Number.isFinite(seen) || Date.now() - seen > RENEW_AFTER_MS) {
    // Sliding renewal: same token, fresh 30-day window on the cookie.
    await db
      .prepare("UPDATE sessions SET last_seen_at = ? WHERE token = ?")
      .bind(new Date().toISOString(), token)
      .run();
    setCookie(SESSION_COOKIE, token, cookieOptions());
  }

  return { userId: row.user_id, signedIn: true };
}

export async function requireViewer(db: D1Database): Promise<Viewer & { userId: string }> {
  const viewer = await resolveViewer(db);
  if (!viewer.userId) throw new Error("Sign in to change anything in this yearbook.");
  return { userId: viewer.userId, signedIn: true };
}

export async function startSession(db: D1Database, userId: string) {
  const token = randomToken();
  const now = new Date().toISOString();
  await db
    .prepare(
      "INSERT INTO sessions (token, user_id, created_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(token, userId, now, now, requestUserAgent())
    .run();
  setCookie(SESSION_COOKIE, token, cookieOptions());
  return token;
}

function clearSessionCookie() {
  setCookie(SESSION_COOKIE, "", { ...cookieOptions(0), maxAge: 0 });
}

export async function endSession(db: D1Database) {
  const token = getCookie(SESSION_COOKIE);
  if (token) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  }
  clearSessionCookie();
}

export async function endAllSessions(db: D1Database, userId: string) {
  await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId).run();
  clearSessionCookie();
}

export async function countSessions(db: D1Database, userId: string) {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?")
    .bind(userId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/* ------------------------------------------------------------------ */
/* rate limiting                                                       */
/* ------------------------------------------------------------------ */

/**
 * Fixed-window counter backed by D1. Good enough to blunt password guessing and
 * signup spam; Cloudflare's own rate limiting rules are the outer layer.
 */
export async function consumeRateLimit(
  db: D1Database,
  key: string,
  limit: number,
  windowSeconds: number,
) {
  const now = Date.now();
  const row = await db
    .prepare("SELECT count, window_start FROM rate_limits WHERE key = ?")
    .bind(key)
    .first<{ count: number; window_start: string }>();

  const started = row ? Date.parse(row.window_start) : Number.NaN;
  const expired = !row || !Number.isFinite(started) || now - started > windowSeconds * 1000;

  if (expired) {
    await db
      .prepare(
        `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start`,
      )
      .bind(key, new Date(now).toISOString())
      .run();
    return;
  }

  if (row.count >= limit) {
    const retryIn = Math.max(1, Math.ceil((windowSeconds * 1000 - (now - started)) / 60000));
    throw new Error(`Too many attempts. Try again in about ${retryIn} minute${retryIn === 1 ? "" : "s"}.`);
  }

  await db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
}
