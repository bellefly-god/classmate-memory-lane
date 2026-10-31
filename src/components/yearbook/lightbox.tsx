import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type LightboxPhoto = { src: string; alt: string };

export function Lightbox({
  photos,
  index,
  onIndexChange,
  onClose,
}: {
  photos: LightboxPhoto[];
  index: number | null;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndexChange((index + 1) % photos.length);
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, photos.length, onClose, onIndexChange]);

  if (index === null || !photos[index]) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="fixed inset-0 z-50 flex flex-col bg-[#0d100c]/95 p-4 text-[#f6f1e6]"
      onClick={onClose}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs tabular-nums opacity-70">
          {index + 1} / {photos.length}
        </p>
        <button type="button" aria-label="Close photo viewer" onClick={onClose}>
          <X className="h-6 w-6" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Previous photo"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange((index - 1 + photos.length) % photos.length);
          }}
          className="hidden shrink-0 rounded-full border border-white/25 p-2 hover:bg-white/10 sm:block"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <figure className="flex min-h-0 flex-col items-center" onClick={(e) => e.stopPropagation()}>
          <img
            src={photos[index].src}
            alt={photos[index].alt}
            className="max-h-[76vh] max-w-full object-contain"
          />
          <figcaption className="mt-3 max-w-xl text-center text-xs opacity-80">
            {photos[index].alt}
          </figcaption>
        </figure>
        <button
          type="button"
          aria-label="Next photo"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange((index + 1) % photos.length);
          }}
          className="hidden shrink-0 rounded-full border border-white/25 p-2 hover:bg-white/10 sm:block"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
