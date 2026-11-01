/**
 * Password hashing for Cloudflare Workers.
 *
 * WebCrypto is the only KDF available inside the Workers runtime, so PBKDF2 is
 * used with SHA-256. The iteration count is a CPU-budget compromise: Workers
 * bills CPU time, and 100k rounds costs roughly 25-40 ms — acceptable on the
 * paid plan, and still far beyond what an attacker can brute-force cheaply.
 *
 * The stored format is `pbkdf2$<iterations>$<base64 hash>` next to a base64
 * salt column, so the iteration count can be raised later without locking
 * anybody out.
 */

const ITERATIONS = 100_000;
const KEY_BITS = 256;
const SALT_BYTES = 16;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 200;

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

/** Compares two byte arrays without leaking the position of the first mismatch. */
function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `That password is longer than ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (/^\s|\s$/.test(password)) return "Don't start or end the password with a space.";
  return null;
}

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(SALT_BYTES)));
  const derived = await derive(password, salt, ITERATIONS);
  return {
    hash: `pbkdf2$${ITERATIONS}$${toBase64(derived)}`,
    salt: toBase64(salt),
  };
}

export async function verifyPassword(
  password: string,
  storedHash: string | null,
  storedSalt: string | null,
): Promise<boolean> {
  if (!storedHash || !storedSalt) return false;
  const [scheme, rounds, digest] = storedHash.split("$");
  if (scheme !== "pbkdf2" || !rounds || !digest) return false;
  const iterations = Number.parseInt(rounds, 10);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;

  let salt: Uint8Array<ArrayBuffer>;
  let expected: Uint8Array;
  try {
    salt = fromBase64(storedSalt);
    expected = fromBase64(digest);
  } catch {
    return false;
  }

  const candidate = await derive(password, salt, iterations);
  return equalBytes(candidate, expected);
}

/** Burns roughly the same CPU as a real check so a missing account isn't obvious. */
export async function fakeVerify(password: string): Promise<void> {
  await derive(password, new Uint8Array(new ArrayBuffer(SALT_BYTES)), ITERATIONS);
}

/** Hex SHA-256 — used to store reset tokens in a form that can't be replayed. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
