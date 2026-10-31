/** Client-side image helpers: files are read locally, downscaled and re-encoded
 *  in the browser, then handed to `uploadPhotoFn` which writes them to R2. */

const MAX_BYTES = 900_000;

function readFile(file: File, onProgress?: (pct: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 60));
    };
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("This file couldn't be read."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This file isn't a supported image."));
    img.src = src;
  });
}

export async function compressImage(
  file: File,
  onProgress?: (pct: number) => void,
  maxDim = 1400,
  quality = 0.72,
): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only JPG, PNG or WebP images are supported.");
  if (file.size > 12_000_000) throw new Error("That photo is over 12 MB. Try a smaller one.");

  const dataUrl = await readFile(file, onProgress);
  onProgress?.(70);
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser blocked image processing.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  onProgress?.(90);
  const out = canvas.toDataURL("image/jpeg", quality);
  if (out.length > MAX_BYTES) {
    onProgress?.(100);
    return canvas.toDataURL("image/jpeg", 0.5);
  }
  onProgress?.(100);
  return out;
}
