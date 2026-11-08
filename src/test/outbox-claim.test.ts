import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { D1Database } from "@/server/env";
import { flushOutbox, type FlushReport } from "@/server/email";

const { bindings } = vi.hoisted(() => ({
  bindings: {
    EMAIL_API_KEY: "test-key" as string | undefined,
    EMAIL_FROM: undefined as string | undefined,
    PUBLIC_ORIGIN: "https://example.test",
  },
}));

vi.mock("@/server/env", () => ({ getBindings: () => bindings }));

type Row = {
  id: string;
  to_email: string;
  to_name: string;
  subject: string;
  body: string;
  send_at: string;
  sent_at: string | null;
  attempts: number;
  last_error: string | null;
};

const row = (id: string): Row => ({
  id,
  to_email: `${id}@example.test`,
  to_name: id,
  subject: "A letter unlocked",
  body: "Hello from the past.",
  send_at: "2020-01-01",
  sent_at: null,
  attempts: 0,
  last_error: null,
});

/**
 * In-memory D1 stand-in. `all()` returns a snapshot of each row (like a real
 * SELECT), while `run()` applies the conditional UPDATE atomically and reports
 * `meta.changes` — the exact behaviour the claim relies on.
 */
class FakeD1 {
  constructor(public rows: Row[]) {}

  prepare(sql: string) {
    const self = this;
    let args: unknown[] = [];
    const stmt = {
      bind(...values: unknown[]) {
        args = values;
        return stmt;
      },
      async all<T>(): Promise<{ results: T[] }> {
        if (!sql.includes("SELECT id, to_email")) throw new Error(`unexpected SQL: ${sql}`);
        const [maxAttempts, today, limit] = [Number(args[0]), String(args[1]), Number(args[2])];
        const results = self.rows
          .filter((r) => r.sent_at === null && r.attempts < maxAttempts && r.send_at <= today)
          .sort((a, b) => a.send_at.localeCompare(b.send_at))
          .slice(0, limit)
          .map((r) => ({ ...r }));
        return { results: results as T[] };
      },
      async first<T>(): Promise<T | null> {
        if (!sql.includes("SELECT COUNT(*)")) throw new Error(`unexpected SQL: ${sql}`);
        const threshold = Number(args[0]);
        const n = self.rows.filter((r) => r.sent_at === null && r.attempts >= threshold).length;
        return { n } as T;
      },
      async run(): Promise<{ meta: { changes: number } }> {
        if (sql.includes("SET attempts = attempts + 1")) {
          const [id, expected] = [String(args[0]), Number(args[1])];
          const target = self.rows.find((r) => r.id === id);
          if (!target || target.sent_at !== null || target.attempts !== expected) {
            return { meta: { changes: 0 } };
          }
          target.attempts += 1;
          return { meta: { changes: 1 } };
        }
        if (sql.includes("SET sent_at")) {
          const [sentAt, id] = [String(args[0]), String(args[1])];
          const target = self.rows.find((r) => r.id === id);
          if (!target || target.sent_at !== null) return { meta: { changes: 0 } };
          target.sent_at = sentAt;
          target.last_error = null;
          return { meta: { changes: 1 } };
        }
        if (sql.includes("SET last_error")) {
          const [message, id] = [String(args[0]), String(args[1])];
          const target = self.rows.find((r) => r.id === id);
          if (!target) return { meta: { changes: 0 } };
          target.last_error = message;
          return { meta: { changes: 1 } };
        }
        throw new Error(`unexpected SQL: ${sql}`);
      },
    };
    return stmt;
  }
}

const asDb = (fake: FakeD1) => fake as unknown as D1Database;

/** `noUncheckedIndexedAccess` is on, so make indexed reads explicit in assertions. */
function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

type FetchResult = { ok: boolean; status: number; text: () => Promise<string> };
const okResult = (): FetchResult => ({ ok: true, status: 200, text: async () => "" });
const fetchMock = vi.fn<() => Promise<FetchResult>>(async () => okResult());
const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

beforeEach(() => {
  bindings.EMAIL_API_KEY = "test-key";
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(okResult());
  vi.stubGlobal("fetch", fetchMock);
  warnSpy.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("flushOutbox atomic claim", () => {
  it("delivers each queued mail exactly once when two flushes overlap", async () => {
    const db = new FakeD1([row("a"), row("b")]);

    const [first, second] = await Promise.all([
      flushOutbox(asDb(db)),
      flushOutbox(asDb(db)),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first.sent + second.sent).toBe(2);
    expect(first.failed + second.failed).toBe(0);
    expect(db.rows.every((r) => r.sent_at !== null)).toBe(true);
    expect(db.rows.every((r) => r.attempts === 1)).toBe(true);
    expect(first.dead).toBe(0);
    expect(second.dead).toBe(0);
  });

  it("clears a previous error when a retry succeeds", async () => {
    const stale = row("a");
    stale.attempts = 1;
    stale.last_error = "provider 503: down";
    const db = new FakeD1([stale]);

    const report = await flushOutbox(asDb(db));

    expect(report).toEqual({ sent: 1, failed: 0, dead: 0, skipped: false });
    expect(stale.attempts).toBe(2);
    expect(stale.sent_at).not.toBeNull();
    expect(stale.last_error).toBeNull();
  });

  it("gives up after three failures, reports the dead letter and warns", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503, text: async () => "down" });
    const db = new FakeD1([row("a")]);

    const reports: FlushReport[] = [];
    for (let i = 0; i < 4; i += 1) reports.push(await flushOutbox(asDb(db)));

    expect(reports.map((r) => r.failed)).toEqual([1, 1, 1, 0]);
    expect(reports.map((r) => r.dead)).toEqual([0, 0, 1, 1]);
    expect(must(reports[3], "last report").sent).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const deadRow = must(db.rows[0], "dead-letter row");
    expect(deadRow.attempts).toBe(3);
    expect(deadRow.sent_at).toBeNull();
    expect(deadRow.last_error).toContain("provider 503");
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("dead=1"));
  });

  it("skips without touching the database when email is not configured", async () => {
    bindings.EMAIL_API_KEY = undefined;
    const db = new FakeD1([row("a")]);

    const report = await flushOutbox(asDb(db));

    expect(report).toEqual({ sent: 0, failed: 0, dead: 0, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
    const idleRow = must(db.rows[0], "idle row");
    expect(idleRow.attempts).toBe(0);
    expect(idleRow.sent_at).toBeNull();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
