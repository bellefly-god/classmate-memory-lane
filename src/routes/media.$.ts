import { createFileRoute } from "@tanstack/react-router";

/**
 * Streams an R2 object back to the browser. Uploaded photos live at
 * `uploads/{userId}/{id}.{ext}`; seed photos are static assets under
 * `/media/demo/*` and never reach this handler.
 */
export const Route = createFileRoute("/media/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const key = (params as { _splat?: string })._splat ?? "";
        const { getBindings } = await import("@/server/env");
        const { serveMedia } = await import("@/server/media");
        try {
          return await serveMedia(request, getBindings().MEDIA, decodeURIComponent(key));
        } catch {
          return new Response("Not found", { status: 404 });
        }
      },
      HEAD: async ({ request, params }) => {
        const key = (params as { _splat?: string })._splat ?? "";
        const { getBindings } = await import("@/server/env");
        const { serveMedia } = await import("@/server/media");
        try {
          return await serveMedia(request, getBindings().MEDIA, decodeURIComponent(key));
        } catch {
          return new Response(null, { status: 404 });
        }
      },
    },
  },
});
