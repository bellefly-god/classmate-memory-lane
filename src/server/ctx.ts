import { getBindings } from "./env";
import { assertSchema } from "./schema";
import { resolveViewer, requireViewer, type Viewer } from "./auth";
import type { D1Database } from "./env";

/** Shared server context: bindings, schema guard, and the current viewer. */
export async function serverCtx(): Promise<{ db: D1Database; viewer: Viewer }> {
  const { DB } = getBindings();
  await assertSchema(DB);
  const viewer = await resolveViewer(DB);
  return { db: DB, viewer };
}

/** Same, but throws when nobody is signed in — used by every write handler. */
export async function writeCtx(): Promise<{ db: D1Database; viewer: Viewer & { userId: string } }> {
  const { DB } = getBindings();
  await assertSchema(DB);
  const viewer = await requireViewer(DB);
  return { db: DB, viewer };
}
