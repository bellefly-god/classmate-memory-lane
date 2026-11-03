// Minimal Cloudflare binding types. Keeping them local avoids pulling in
// @cloudflare/workers-types and keeps the server bundle small.

export type D1Result<T = unknown> = {
  results: T[];
  success: boolean;
  meta: { duration?: number; changes?: number; last_row_id?: number };
};

export type D1PreparedStatement = {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run<T = unknown>(): Promise<D1Result<T>>;
};

export type D1Database = {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number }>;
};

export type R2ObjectBody = {
  body: ReadableStream;
  size: number;
  etag: string;
  httpMetadata?: { contentType?: string };
  writeHttpMetadata(headers: Headers): void;
};

export type R2Bucket = {
  get(key: string): Promise<R2ObjectBody | null>;
  head(key: string): Promise<{ size: number; etag: string } | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
  list(options?: {
    prefix?: string;
    limit?: number;
  }): Promise<{ objects: { key: string; size?: number }[] }>;
};

export type Bindings = {
  DB: D1Database;
  MEDIA: R2Bucket;
  /** Set with `wrangler secret put EMAIL_API_KEY`. Absent = email stays off. */
  EMAIL_API_KEY?: string;
  /** Overridable sender, defaults to the address verified with the provider. */
  EMAIL_FROM?: string;
  /** Public origin used in emailed links. */
  PUBLIC_ORIGIN?: string;
  /** When present, `/api/maintenance` requires it in `x-maintenance-key`. */
  MAINTENANCE_KEY?: string;
  /** OAuth credentials. Set with `wrangler secret put GOOGLE_CLIENT_SECRET` etc. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TWITTER_CLIENT_ID?: string;
  TWITTER_CLIENT_SECRET?: string;
};

/**
 * Nitro's Cloudflare preset installs the worker env on `globalThis.__env__` for
 * every request, so server functions and server routes can reach the D1 and R2
 * bindings without threading `env` through the whole call stack.
 */
export class MissingBindingsError extends Error {
  constructor() {
    super(
      "Cloudflare bindings are missing. Deploy with the D1 and R2 bindings in wrangler.jsonc, or run `bun run build && bunx wrangler dev` locally.",
    );
    this.name = "MissingBindingsError";
  }
}

export function hasBindings(): boolean {
  const env = (globalThis as unknown as { __env__?: Partial<Bindings> }).__env__;
  return Boolean(env?.DB && env?.MEDIA);
}

export function getBindings(): Bindings {
  const env = (globalThis as unknown as { __env__?: Partial<Bindings> }).__env__;
  if (!env?.DB || !env?.MEDIA) throw new MissingBindingsError();
  return env as Bindings;
}
