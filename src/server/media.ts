import type { R2Bucket } from "./env";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const MAX_BYTES = 5 * 1024 * 1024;

export type UploadResult = { url: string; key: string };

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

  const key = `uploads/${userId}/${crypto.randomUUID().slice(0, 12)}.${ext}`;
  await bucket.put(key, bytes, {
    httpMetadata: { contentType: mime, cacheControl: "public, max-age=31536000, immutable" },
  });

  return { url: `/media/${key}`, key };
}

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

export async function serveMedia(request: Request, bucket: R2Bucket, key: string) {
  if (!key || key.includes("..") || key.startsWith("/")) {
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
