/**
 * OAuth 2.0 helpers for Google and Twitter/X sign-in.
 *
 * Credentials are read from environment variables:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
 *   TWITTER_CLIENT_ID, TWITTER_CLIENT_SECRET
 *
 * Adapted from THE JURY's OAuth implementation.
 */

/* ------------------------------ PKCE ---------------------------------- */

function base64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i] ?? 0);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomToken(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return base64url(arr.buffer);
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return base64url(digest);
}

import { getBindings } from "./env";

/* --------------------------- Config ----------------------------------- */

export type OAuthProvider = "google" | "twitter";

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
}

export function getOAuthConfig(provider: OAuthProvider): OAuthConfig | null {
  const env = getBindings();

  if (provider === "google") {
    const id = env.GOOGLE_CLIENT_ID;
    const secret = env.GOOGLE_CLIENT_SECRET;
    if (!id || !secret) return null;
    return { clientId: id, clientSecret: secret };
  }

  if (provider === "twitter") {
    const id = env.TWITTER_CLIENT_ID;
    const secret = env.TWITTER_CLIENT_SECRET;
    if (!id || !secret) return null;
    return { clientId: id, clientSecret: secret };
  }

  return null;
}

/* --------------------------- Google ----------------------------------- */

export function googleAuthUrl(cfg: OAuthConfig, redirectUri: string, state: string): string {
  const p = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "online",
    prompt: "select_account",
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + p.toString();
}

export interface OAuthProfile {
  provider: OAuthProvider;
  providerId: string;
  email: string | null;
  nickname: string;
  avatar: string | null;
}

export async function googleProfile(code: string, cfg: OAuthConfig, redirectUri: string): Promise<OAuthProfile> {
  const body = new URLSearchParams({
    code,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const tr = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const tok = (await tr.json()) as { access_token?: string };
  if (!tok.access_token) throw new Error("google_token_failed");

  const ur = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { authorization: "Bearer " + tok.access_token },
  });
  const u = (await ur.json()) as { sub?: string; email?: string; name?: string; picture?: string };
  if (!u || !u.sub) throw new Error("google_userinfo_failed");

  return {
    provider: "google",
    providerId: String(u.sub),
    email: u.email || null,
    nickname: u.name || u.email?.split("@")[0] || "Google user",
    avatar: u.picture || null,
  };
}

/* --------------------------- Twitter ---------------------------------- */

export function twitterAuthUrl(cfg: OAuthConfig, redirectUri: string, state: string, challenge: string): string {
  const p = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    scope: "users.read tweet.read",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return "https://x.com/i/oauth2/authorize?" + p.toString();
}

/* HTTP Basic wants standard base64 *with* its padding. Stripping the `=` is
   right for PKCE (base64url) and wrong here: a strict decoder on the other end
   reads an unpadded string as malformed and answers 401. */
function basicAuth(id: string, secret: string): string {
  return "Basic " + btoa(id + ":" + secret);
}

export async function twitterProfile(
  code: string,
  verifier: string,
  cfg: OAuthConfig,
  redirectUri: string,
): Promise<OAuthProfile> {
  const base = {
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
    code_verifier: verifier,
  };
  const post = (extra: Record<string, string>) =>
    fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: basicAuth(cfg.clientId, cfg.clientSecret),
      },
      body: new URLSearchParams({ ...base, ...extra }).toString(),
    });

  // Some app configurations insist on client_id in the body even with Basic auth.
  let tr = await post({});
  if (tr.status === 400 || tr.status === 401) {
    const probe = await tr.clone().json().catch(() => ({}) as { error?: string });
    if (probe && probe.error === "invalid_request") tr = await post({ client_id: cfg.clientId });
  }

  const tok = (await tr.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!tok.access_token) {
    const why = [tok.error, tok.error_description].filter(Boolean).join(": ");
    throw new Error("twitter_token_failed: " + (why || "HTTP " + tr.status));
  }

  const ur = await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url", {
    headers: { authorization: "Bearer " + tok.access_token },
  });
  const j = (await ur.json()) as {
    data?: { id?: string; name?: string; username?: string; profile_image_url?: string };
  };
  const u = j && j.data;
  if (!u || !u.id) throw new Error("twitter_userinfo_failed");

  return {
    provider: "twitter",
    providerId: String(u.id),
    email: null,
    nickname: u.name || u.username || "X user",
    avatar: u.profile_image_url || null,
  };
}
