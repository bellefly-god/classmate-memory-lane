import { createFileRoute } from "@tanstack/react-router";
import { getOAuthConfig, randomToken, pkceChallenge, googleAuthUrl, twitterAuthUrl } from "@/server/oauth";
import type { OAuthProvider } from "@/server/oauth";

const OAUTH_STATE_COOKIE = "oy_oauth_state";
const OAUTH_PKCE_COOKIE = "oy_oauth_pkce";
const COOKIE_MAX_AGE = 600; // 10 minutes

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

export const Route = createFileRoute("/api/auth/oauth/$provider")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const provider = params.provider as OAuthProvider;
        const origin = new URL(request.url).origin;
        const cfg = getOAuthConfig(provider);

        if (!cfg) {
          return new Response(null, {
            status: 302,
            headers: { location: origin + "/auth?error=unconfigured" },
          });
        }

        const state = randomToken(16);
        const redirectUri = `${origin}/api/auth/callback/${provider}`;
        const headers = new Headers({ location: "" });
        headers.append("set-cookie", cookieHeader(OAUTH_STATE_COOKIE, state, COOKIE_MAX_AGE));

        if (provider === "google") {
          headers.set("location", googleAuthUrl(cfg, redirectUri, state));
        } else if (provider === "twitter") {
          const verifier = randomToken(48);
          const challenge = await pkceChallenge(verifier);
          headers.append("set-cookie", cookieHeader(OAUTH_PKCE_COOKIE, verifier, COOKIE_MAX_AGE));
          headers.set("location", twitterAuthUrl(cfg, redirectUri, state, challenge));
        } else {
          return new Response(null, {
            status: 302,
            headers: { location: origin + "/auth?error=unsupported" },
          });
        }

        return new Response(null, { status: 302, headers });
      },
    },
  },
});
