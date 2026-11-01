import { createFileRoute } from "@tanstack/react-router";

/**
 * Deployment self-check. Confirms the D1 and R2 bindings are actually wired up
 * (a 404 here usually means the worker was deployed without its bindings).
 *
 * Deliberately quiet: no row counts (they leak how many people use the site),
 * and the R2 probe only writes when the marker object is missing, so a public
 * endpoint can't be used to burn write operations.
 */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const report: Record<string, unknown> = { ok: false };
        try {
          const { getBindings } = await import("@/server/env");
          const { DB, MEDIA } = getBindings();

          const tables = await DB.prepare(
            "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'",
          ).first<{ n: number }>();
          report["db"] = { reachable: Boolean(tables), tables: tables?.n ?? 0 };

          const key = "health/probe.txt";
          let head = await MEDIA.head(key);
          if (!head) {
            await MEDIA.put(key, new TextEncoder().encode("ok"));
            head = await MEDIA.head(key);
          }
          report["r2"] = head ? { reachable: true, size: head.size } : null;

          report["ok"] = Boolean(tables && head);
        } catch (error) {
          report["error"] = error instanceof Error ? error.message : String(error);
        }
        return Response.json(report, {
          status: report["ok"] ? 200 : 503,
          headers: { "cache-control": "no-store", "x-robots-tag": "noindex" },
        });
      },
    },
  },
});
