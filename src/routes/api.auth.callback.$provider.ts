import { createFileRoute } from "@tanstack/react-router";
import { getOAuthConfig, googleProfile, twitterProfile } from "@/server/oauth";
import type { OAuthProvider } from "@/server/oauth";

const OAUTH_STATE_COOKIE = "oy_oauth_state";
const OAUTH_PKCE_COOKIE = "oy_oauth_pkce";

function getCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie") || "";
  const m = raw.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  const value = m?.[1];
  return value ? decodeURIComponent(value) : null;
}

function cookieHeader(name: string, value: string, maxAge: number): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  return parts.join("; ");
}

function clearCookie(name: string): string {
  return cookieHeader(name, "", 0);
}

export const Route = createFileRoute("/api/auth/callback/$provider")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const provider = params.provider as OAuthProvider;
        const url = new URL(request.url);
        const origin = url.origin;

        const fail = (reason: string) =>
          new Response(null, {
            status: 302,
            headers: { location: `${origin}/auth?error=${encodeURIComponent(reason)}` },
          });

        // Blunt brute-force on the token exchange: fixed-window counter per IP.
        const ip = request.headers.get("cf-connecting-ip") || "unknown";
        try {
          const { consumeRateLimit } = await import("@/server/auth");
          const { getBindings } = await import("@/server/env");
          await consumeRateLimit(getBindings().DB, `oauth_cb:${ip}`, 10, 10 * 60);
        } catch {
          return fail("rate_limited");
        }

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const oauthError = url.searchParams.get("error");

        if (oauthError || !code || !state) return fail("oauth_denied");
        if (state !== getCookie(request, OAUTH_STATE_COOKIE)) return fail("state_mismatch");

        const cfg = getOAuthConfig(provider);
        if (!cfg) return fail("unconfigured");

        const redirectUri = `${origin}/api/auth/callback/${provider}`;
        let profile;
        try {
          if (provider === "google") {
            profile = await googleProfile(code, cfg, redirectUri);
          } else if (provider === "twitter") {
            const verifier = getCookie(request, OAUTH_PKCE_COOKIE);
            if (!verifier) return fail("pkce_missing");
            profile = await twitterProfile(code, verifier, cfg, redirectUri);
          } else {
            return fail("unsupported");
          }
        } catch (e) {
          console.error(`[oauth] ${provider} callback failed:`, e instanceof Error ? e.message : String(e));
          return fail("token_failed");
        }

        try {
          const { signInWithOAuth } = await import("@/server/repo");
          const { startSession, sessionCookieHeader } = await import("@/server/auth");
          const { getBindings } = await import("@/server/env");
          const result = await signInWithOAuth(
            profile.provider,
            profile.providerId,
            profile.email,
            profile.nickname,
            profile.avatar,
          );
          const token = await startSession(getBindings().DB, result.userId);

          const headers = new Headers({ location: `${origin}/classes` });
          headers.append("set-cookie", sessionCookieHeader(token));
          headers.append("set-cookie", clearCookie(OAUTH_STATE_COOKIE));
          headers.append("set-cookie", clearCookie(OAUTH_PKCE_COOKIE));
          return new Response(null, { status: 302, headers });
        } catch (e) {
          console.error("[oauth] signInWithOAuth failed:", e instanceof Error ? e.message : String(e));
          return fail("account_failed");
        }
      },
    },
  },
});
