import { beforeEach, describe, expect, it, vi } from "vitest";

const handler = vi.hoisted(() => vi.fn(() => new Response("application")));
vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: handler } }));
vi.mock("@/lib/error-capture", () => ({ consumeLastCapturedError: vi.fn() }));
import server from "@/server";

describe("SEO origin redirect", () => {
  beforeEach(() => handler.mockClear());

  it.each(["GET", "HEAD"])("redirects alias %s without losing path or query", async (method) => {
    const response = await server.fetch(
      new Request("https://ouryearbook.ariflim813.workers.dev/trends?ref=class%20chat", { method }),
      {},
      {},
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://ouryearbook.pagecleans.com/trends?ref=class%20chat",
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    ["https://ouryearbook.pagecleans.com/trends", "GET"],
    ["http://localhost:3000/trends", "GET"],
    ["https://ouryearbook.ariflim813.workers.dev/api/auth/callback/google", "POST"],
  ])("serves %s %s without an origin redirect", async (url, method) => {
    const response = await server.fetch(new Request(url, { method }), {}, {});
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("application");
    expect(handler).toHaveBeenCalledOnce();
  });
});
