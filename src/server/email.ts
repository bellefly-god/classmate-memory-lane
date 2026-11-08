import { getBindings, type D1Database } from "./env";
import { todayIso as today } from "../lib/format";

/**
 * Email is optional infrastructure. When `EMAIL_API_KEY` is not set the app
 * behaves exactly as before — preferences still save, but nothing is queued or
 * sent and the UI says delivery isn't switched on yet. When it is set,
 * time-sensitive mail goes out on the request path (`deliverNow`) while bulk
 * notices are queued for the nightly job.
 */
const DEFAULT_FROM = "OurYearbook <hello@pagecleans.com>";
const DEFAULT_ORIGIN = "https://ouryearbook.pagecleans.com";
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const MAX_ATTEMPTS = 3;

export function emailConfigured(): boolean {
  try {
    return Boolean(getBindings().EMAIL_API_KEY);
  } catch {
    return false;
  }
}

export function publicOrigin(): string {
  try {
    return getBindings().PUBLIC_ORIGIN ?? DEFAULT_ORIGIN;
  } catch {
    return DEFAULT_ORIGIN;
  }
}

export type Mail = {
  to: string;
  name?: string;
  subject: string;
  /** Plain text. The HTML part is derived from it so the two never drift. */
  text: string;
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function deliver(mail: Mail): Promise<void> {
  const { EMAIL_API_KEY, EMAIL_FROM } = getBindings();
  if (!EMAIL_API_KEY) throw new Error("EMAIL_API_KEY is not configured");

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${EMAIL_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: EMAIL_FROM ?? DEFAULT_FROM,
      to: [mail.to],
      subject: mail.subject,
      html: `<div style="font-family:Georgia,serif;font-size:15px;line-height:1.7;color:#173D32">${escapeHtml(mail.text).replace(/\n/g, "<br>")}</div>`,
      text: mail.text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`provider ${response.status}: ${detail.slice(0, 200)}`);
  }
}

export type DeliverReport = { delivered: boolean; error?: string | undefined };

/**
 * Transactional mail that must arrive inside its own lifetime — a password
 * reset link expires in an hour, so it cannot wait for the nightly outbox.
 * Runs on the request path and never throws: the caller keeps one uniform
 * response whether the provider is up, down, or the address is unknown.
 */
export async function deliverNow(mail: Mail): Promise<DeliverReport> {
  try {
    await deliver(mail);
    return { delivered: true };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "unknown";
    // The response is intentionally uniform, so the log is the only place a
    // failed transactional send can be noticed.
    console.warn(`[email] deliverNow failed: ${message}`);
    return { delivered: false, error: message };
  }
}

/**
 * Queues a message instead of sending it inline, so a provider outage never
 * turns into a failed user action. `send_at` is a plain date: the nightly job
 * drains everything that is due.
 */
export async function queueEmail(
  db: D1Database,
  kind: string,
  mail: Mail,
  sendAt = today(),
): Promise<void> {
  if (!emailConfigured()) return;
  await db
    .prepare(
      `INSERT INTO email_outbox
         (id, kind, to_email, to_name, subject, body, send_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      `mail-${crypto.randomUUID().slice(0, 12)}`,
      kind,
      mail.to,
      mail.name ?? "",
      mail.subject,
      mail.text,
      sendAt,
      new Date().toISOString(),
    )
    .run();
}

export type FlushReport = { sent: number; failed: number; dead: number; skipped: boolean };

/**
 * Drains due messages. Safe to call repeatedly *and* concurrently: every row is
 * claimed with a conditional UPDATE before any provider call, so two overlapping
 * maintenance runs cannot deliver the same message twice. No migration is
 * needed — `attempts` doubles as the claim token and the retry counter.
 */
export async function flushOutbox(db: D1Database, limit = 25): Promise<FlushReport> {
  if (!emailConfigured()) return { sent: 0, failed: 0, dead: 0, skipped: true };

  const due = await db
    .prepare(
      `SELECT id, to_email, to_name, subject, body, attempts FROM email_outbox
        WHERE sent_at IS NULL AND attempts < ? AND send_at <= ?
        ORDER BY send_at ASC LIMIT ?`,
    )
    .bind(MAX_ATTEMPTS, today(), limit)
    .all<{
      id: string;
      to_email: string;
      to_name: string;
      subject: string;
      body: string;
      attempts: number;
    }>();

  let sent = 0;
  let failed = 0;

  for (const row of due.results) {
    // Atomic claim. A second run selected the same `attempts` value but its
    // conditional UPDATE matches zero rows, so it skips instead of re-sending.
    const claimed = await db
      .prepare(
        `UPDATE email_outbox SET attempts = attempts + 1
          WHERE id = ? AND sent_at IS NULL AND attempts = ?`,
      )
      .bind(row.id, row.attempts)
      .run();
    if ((claimed.meta?.changes ?? 0) === 0) continue;

    try {
      await deliver({
        to: row.to_email,
        name: row.to_name,
        subject: row.subject,
        text: row.body,
      });
      await db
        .prepare(
          "UPDATE email_outbox SET sent_at = ?, last_error = NULL WHERE id = ? AND sent_at IS NULL",
        )
        .bind(new Date().toISOString(), row.id)
        .run();
      sent += 1;
    } catch (error) {
      failed += 1;
      await db
        .prepare("UPDATE email_outbox SET last_error = ? WHERE id = ?")
        .bind(error instanceof Error ? error.message.slice(0, 300) : "unknown", row.id)
        .run();
    }
  }

  // Dead letters: exhausted all retries and still unsent. There is no dead-letter
  // column, so surface the count in the report and in the Worker log instead of
  // leaving them silently stranded in the outbox.
  const deadRow = await db
    .prepare("SELECT COUNT(*) AS n FROM email_outbox WHERE sent_at IS NULL AND attempts >= ?")
    .bind(MAX_ATTEMPTS)
    .first<{ n: number }>();
  const dead = deadRow?.n ?? 0;

  if (failed > 0 || dead > 0) {
    console.warn(
      `[email] flush: sent=${sent} failed=${failed} dead=${dead} (dead exhausted ${MAX_ATTEMPTS} attempts)`,
    );
  }

  return { sent, failed, dead, skipped: false };
}

/* ------------------------------------------------------------------ */
/* templates                                                           */
/* ------------------------------------------------------------------ */

const sign = () => `\n\n— OurYearbook\n${publicOrigin()}`;

export function passwordResetMail(to: string, name: string, link: string): Mail {
  return {
    to,
    name,
    subject: "Reset your OurYearbook password",
    text: `Hi ${name},\n\nSomeone asked to reset the password for this account. If it was you, open this link within the next hour:\n\n${link}\n\nIf it wasn't you, ignore this email — nothing has changed.${sign()}`,
  };
}

export function letterUnlockedMail(to: string, name: string, fromName: string, link: string): Mail {
  return {
    to,
    name,
    subject: `${fromName} left you a letter`,
    text: `Hi ${name},\n\nA letter ${fromName} wrote to you has just unlocked. It waited exactly as long as it was supposed to.\n\n${link}${sign()}`,
  };
}

export function anniversaryMail(
  to: string,
  name: string,
  className: string,
  count: number,
  link: string,
  period: string,
): Mail {
  const noun = count === 1 ? "memory" : "memories";
  return {
    to,
    name,
    subject: `${count} ${noun} from ${className}`,
    text: `Hi ${name},\n\n${count} ${noun} in ${className} ${count === 1 ? "has" : "have"} an anniversary ${period}.\n\n${link}${sign()}`,
  };
}
