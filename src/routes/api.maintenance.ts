import { createFileRoute } from "@tanstack/react-router";

/**
 * Nightly housekeeping: a logical D1 dump into R2 (14-day retention), stale
 * session/reset/rate-limit cleanup, the letter-unlock and anniversary
 * notifications, then the email outbox.
 *
 * Safe to call as often as you like — the backup is claimed once per day, every
 * notification goes through a `system_state` claim, and each queued email is
 * claimed before delivery, so overlapping calls do not double-send. A second
 * call is otherwise a no-op. `.github/workflows/nightly.yml` hits it every
 * morning; nothing about the request path depends on it having run.
 *
 * If the `MAINTENANCE_KEY` secret is set, the caller must send it back in
 * `x-maintenance-key`. Without the secret the endpoint stays open (and still
 * idempotent) so a fresh deployment is never left without housekeeping.
 */
export const Route = createFileRoute("/api/maintenance")({
  server: {
    handlers: {
      GET: async ({ request }) => handle(request),
      POST: async ({ request }) => handle(request),
    },
  },
});

const NO_STORE = { "cache-control": "no-store", "x-robots-tag": "noindex" };

/** Length-independent comparison so a wrong key leaks nothing by timing. */
function sameSecret(given: string, expected: string) {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function handle(request: Request) {
  try {
    const { getBindings } = await import("@/server/env");
    const bindings = getBindings();

    if (bindings.MAINTENANCE_KEY) {
      const given = request.headers.get("x-maintenance-key") ?? "";
      if (!sameSecret(given, bindings.MAINTENANCE_KEY)) {
        return Response.json({ ok: false, error: "Not allowed." }, { status: 401, headers: NO_STORE });
      }
    }

    const { runMaintenance } = await import("@/server/ops");
    const report = await runMaintenance(bindings.DB, bindings.MEDIA);
    return Response.json({ ok: true, ...report }, { headers: NO_STORE });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
