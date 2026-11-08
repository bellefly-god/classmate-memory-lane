import type { D1Database, R2Bucket } from "./env";
import { todayIso } from "../lib/format";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const MAX_BYTES = 5 * 1024 * 1024;
const DAILY_PHOTOS = 40;
const DAILY_BYTES = 40 * 1024 * 1024;

export type UploadResult = { url: string; key: string; contentType: string };

/**
 * Checks the actual file signature instead of trusting the declared MIME type,
 * so a renamed script can't slip into the bucket dressed as an image.
 */
function looksLikeImage(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 16) return false;
  const at = (i: number) => bytes[i] ?? 0;

  if (mime === "image/jpeg") return at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff;
  if (mime === "image/png") {
    return at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47;
  }
  if (mime === "image/webp") {
    const riff = String.fromCharCode(at(0), at(1), at(2), at(3));
    const webp = String.fromCharCode(at(8), at(9), at(10), at(11));
    return riff === "RIFF" && webp === "WEBP";
  }
  if (mime === "image/avif") {
    const box = String.fromCharCode(at(4), at(5), at(6), at(7));
    const brand = String.fromCharCode(at(8), at(9), at(10), at(11));
    return box === "ftyp" && (brand === "avif" || brand === "avis" || brand === "mif1");
  }
  return false;
}

/**
 * Per-person daily ceiling. Reserving before the upload means a failed upload
 * still costs a slot — a fair trade for keeping R2 from becoming free storage
 * for a single account.
 */
export async function reserveUploadQuota(db: D1Database, userId: string, bytes: number) {
  const day = todayIso();
  const row = await db
    .prepare("SELECT count, bytes FROM upload_quota WHERE user_id = ? AND day = ?")
    .bind(userId, day)
    .first<{ count: number; bytes: number }>();

  if ((row?.count ?? 0) >= DAILY_PHOTOS) {
    throw new Error("That's 40 photos today — the limit resets tomorrow.");
  }
  if ((row?.bytes ?? 0) + bytes > DAILY_BYTES) {
    throw new Error("You've hit today's upload size limit. Try again tomorrow.");
  }

  await db
    .prepare(
      `INSERT INTO upload_quota (user_id, day, count, bytes) VALUES (?, ?, 1, ?)
       ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1, bytes = bytes + excluded.bytes`,
    )
    .bind(userId, day, bytes)
    .run();
}

/** Stores a data-URL image in R2 and returns the public media path. */
export async function storePhoto(
  bucket: R2Bucket,
  userId: string,
  dataUrl: string,
): Promise<UploadResult> {
  const match = /^data:(image\/[a-z+]+);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) throw new Error("That photo could not be read. Try a JPG or PNG.");

  const mime = match[1]!.toLowerCase();
  const ext = MIME_EXT[mime];
  if (!ext) throw new Error("Only JPG, PNG, WebP or AVIF images are supported.");

  const binary = atob(match[2]!.replace(/\s/g, ""));
  if (binary.length > MAX_BYTES) throw new Error("That photo is larger than 5 MB after resizing.");

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

  if (!looksLikeImage(bytes, mime)) {
    throw new Error("That file doesn't look like a real image. Try re-saving it as a JPG.");
  }

  const key = `uploads/${userId}/${crypto.randomUUID().slice(0, 12)}.${ext}`;
  await bucket.put(key, bytes, {
    httpMetadata: { contentType: mime, cacheControl: "public, max-age=31536000, immutable" },
  });

  return { url: `/media/${key}`, key, contentType: mime };
}

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

/**
 * Prefixes that exist in the bucket but must never be served as public media:
 * `backups/` holds the nightly D1 dump, `health/` is the liveness marker.
 */
const PRIVATE_PREFIXES = ["backups/", "health/"];

export async function serveMedia(request: Request, bucket: R2Bucket, key: string) {
  if (!key || key.includes("..") || key.startsWith("/")) {
    return new Response("Not found", { status: 404 });
  }
  if (PRIVATE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
    return new Response("Not found", { status: 404 });
  }

  const object = await bucket.get(key);
  if (!object) return new Response("Not found", { status: 404 });

  const etag = object.etag;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { etag } });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.get("content-type")) {
    const ext = key.split(".").pop()?.toLowerCase() ?? "";
    headers.set("content-type", CONTENT_TYPES[ext] ?? "application/octet-stream");
  }
  headers.set("etag", etag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");

  if (request.method === "HEAD") {
    headers.set("content-length", String(object.size));
    return new Response(null, { headers });
  }

  return new Response(object.body, { headers });
}
