import { getCookie, setCookie, getRequestUrl } from "@tanstack/react-start/server";
import type { D1Database } from "./env";

export const SESSION_COOKIE = "oy_session";
export const GUEST_COOKIE = "oy_guest";
export const DEMO_USER_ID = "alex";

const MAX_AGE = 60 * 60 * 24 * 180;

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieOptions() {
  let secure = true;
  try {
    secure = getRequestUrl().protocol === "https:";
  } catch {
    secure = false;
  }
  return { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: MAX_AGE, secure };
}

export type Viewer = { userId: string; signedIn: boolean };

/**
 * Resolves the viewer from the session cookie. A first visit silently opens a
 * demo session so the sample class is browsable; the guest cookie lets someone
 * step out of the demo account without being signed straight back in.
 */
export async function resolveViewer(db: D1Database): Promise<Viewer> {
  const token = getCookie(SESSION_COOKIE);
  if (token) {
    const row = await db
      .prepare("SELECT user_id FROM sessions WHERE token = ?")
      .bind(token)
      .first<{ user_id: string }>();
    if (row?.user_id) return { userId: row.user_id, signedIn: true };
  }

  if (getCookie(GUEST_COOKIE) === "1") {
    return { userId: DEMO_USER_ID, signedIn: false };
  }

  const fresh = randomToken();
  await db
    .prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)")
    .bind(fresh, DEMO_USER_ID, new Date().toISOString())
    .run();
  setCookie(SESSION_COOKIE, fresh, cookieOptions());
  return { userId: DEMO_USER_ID, signedIn: true };
}

export async function requireViewer(db: D1Database): Promise<Viewer> {
  const viewer = await resolveViewer(db);
  if (!viewer.signedIn) throw new Error("Sign in to change anything in this yearbook.");
  return viewer;
}

export async function startSession(db: D1Database, userId: string) {
  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)")
    .bind(token, userId, new Date().toISOString())
    .run();
  setCookie(SESSION_COOKIE, token, cookieOptions());
  setCookie(GUEST_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}

export async function endSession(db: D1Database) {
  const token = getCookie(SESSION_COOKIE);
  if (token) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  }
  setCookie(SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  setCookie(GUEST_COOKIE, "1", cookieOptions());
}
