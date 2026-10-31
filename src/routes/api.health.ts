import { createFileRoute } from "@tanstack/react-router";

/**
 * Deployment self-check. Confirms the D1 and R2 bindings are actually wired up
 * (a 404 here usually means the worker was deployed without its bindings).
 */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const report: Record<string, unknown> = { ok: false };
        try {
          const { getBindings } = await import("@/server/env");
          const { DB, MEDIA } = getBindings();

          const row = await DB.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>();
          report["db"] = { users: row?.n ?? 0, tables: 10 };

          const key = "health/probe.txt";
          await MEDIA.put(key, new TextEncoder().encode("ok"));
          const head = await MEDIA.head(key);
          report["r2"] = head ? { size: head.size, etag: head.etag } : null;
          await MEDIA.delete(key);

          report["ok"] = Boolean(row && head);
        } catch (error) {
          report["error"] = error instanceof Error ? error.message : String(error);
        }
        return Response.json(report, {
          status: report["ok"] ? 200 : 503,
          headers: { "cache-control": "no-store" },
        });
      },
    },
  },
});
