import { useRef, useState } from "react";
import { ImagePlus, RotateCcw, X } from "lucide-react";
import { compressImage } from "@/lib/image";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  name: string;
  file?: File | undefined;
  pct: number;
  stage: "resize" | "upload";
  error?: string | undefined;
};

/**
 * Resizes in the browser, then uploads to Cloudflare R2 through the
 * `uploadPhotoFn` server function. The form only ever holds the returned
 * `/media/...` URL, never a multi-megabyte data URL.
 */
async function uploadFile(file: File, onProgress: (pct: number) => void): Promise<string> {
  const dataUrl = await compressImage(file, (pct) => onProgress(Math.round(pct * 0.7)));
  onProgress(72);
  const { uploadPhotoFn } = await import("@/lib/api");
  const result = await uploadPhotoFn({ data: { dataUrl } });
  if (!result.ok) throw new Error(result.error);
  onProgress(100);
  return result.url;
}

export function PhotoUploader({
  value,
  onChange,
  max = 6,
  hint,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);

  const run = async (item: Item) => {
    if (!item.file) return;
    try {
      const url = await uploadFile(item.file, (pct) =>
        setItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, pct, stage: pct > 70 ? "upload" : "resize" } : i)),
        ),
      );
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      onChange([...value, url]);
    } catch (err) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, error: err instanceof Error ? err.message : "Upload failed." }
            : i,
        ),
      );
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = max - value.length - items.filter((i) => !i.error).length;
    const list = Array.from(files).slice(0, Math.max(room, 0));
    const queued: Item[] = list.map((file) => ({
      id: `${file.name}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      file,
      pct: 0,
      stage: "resize",
    }));
    setItems((prev) => [...prev, ...queued]);
    for (const item of queued) await run(item);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {value.map((src, idx) => (
          <div key={src.slice(-24) + idx} className="relative h-24 w-24 overflow-hidden bg-muted">
            <img src={src} alt={`Selected photo ${idx + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={`Remove photo ${idx + 1}`}
              onClick={() => onChange(value.filter((_, i) => i !== idx))}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-overlay/80 text-overlay-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "relative grid h-24 w-24 place-items-center overflow-hidden border border-border bg-card p-2 text-center",
              item.error && "border-destructive/60",
            )}
          >
            {item.error ? (
              <>
                <p className="text-[10px] leading-tight text-destructive">{item.error}</p>
                <button
                  type="button"
                  onClick={() => {
                    setItems((prev) =>
                      prev.map((i) =>
                        i.id === item.id ? { ...i, error: undefined, pct: 0 } : i,
                      ),
                    );
                    void run({ ...item, error: undefined });
                  }}
                  className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-primary"
                >
                  <RotateCcw className="h-3 w-3" /> Retry
                </button>
              </>
            ) : (
              <>
                <p className="truncate text-[10px] text-muted-foreground">{item.name}</p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded bg-muted">
                  <div
                    className="h-full bg-primary transition-[width] duration-200"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">
                  {item.stage === "upload" ? "Uploading" : "Resizing"} {item.pct}%
                </p>
              </>
            )}
          </div>
        ))}

        {value.length + items.filter((i) => !i.error).length < max ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="grid h-24 w-24 place-items-center border border-dashed border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <span className="flex flex-col items-center gap-1 text-[11px]">
              <ImagePlus className="h-5 w-5" /> Add photo
            </span>
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {hint ??
          `JPG or PNG, up to ${max} photos. Resized in your browser, then stored in Cloudflare R2.`}
      </p>
    </div>
  );
}
