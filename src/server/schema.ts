import type { D1Database } from "./env";

/**
 * The schema is owned by `migrations/*.sql` and applied with
 * `wrangler d1 execute --remote --file=...`. Nothing is created at runtime:
 * running DDL (and seeding demo rows) on every cold isolate was both slow and
 * a way to silently re-seed a production database.
 *
 * This guard only proves the database has been migrated, so a misconfigured
 * environment fails with a readable message instead of a raw SQL error.
 */
let ready: Promise<void> | undefined;

export function assertSchema(db: D1Database): Promise<void> {
  ready ??= (async () => {
    try {
      await db.prepare("SELECT 1 FROM users LIMIT 1").run();
      await db.prepare("SELECT 1 FROM rate_limits LIMIT 1").run();
      await db.prepare("SELECT 1 FROM upload_quota LIMIT 1").run();
      await db.prepare("SELECT 1 FROM oauth_identities LIMIT 1").run();
    } catch (error) {
      ready = undefined;
      throw new Error(
        "The database is missing tables. Apply migrations/0001_init.sql through " +
          "migrations/0005_oauth.sql before serving traffic.",
        { cause: error },
      );
    }
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
