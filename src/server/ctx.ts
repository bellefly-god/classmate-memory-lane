import { getBindings } from "./env";
import { ensureDatabase } from "./schema";
import { resolveViewer, requireViewer, type Viewer } from "./auth";
import type { D1Database } from "./env";

/** Shared server context: bindings, schema/seed guard, and the current viewer. */
export async function serverCtx(): Promise<{ db: D1Database; viewer: Viewer }> {
  const { DB } = getBindings();
  await ensureDatabase(DB);
  const viewer = await resolveViewer(DB);
  return { db: DB, viewer };
}

export async function writeCtx(): Promise<{ db: D1Database; viewer: Viewer }> {
  const { DB } = getBindings();
  await ensureDatabase(DB);
  const viewer = await requireViewer(DB);
  return { db: DB, viewer };
}
