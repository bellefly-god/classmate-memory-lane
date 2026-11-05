import { Link } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { revealDelay } from "@/lib/reveal";
import { formatDate } from "@/lib/format";
import type { Memory } from "@/lib/yearbook-data";
import { photoCount, storyCount, useStore } from "@/lib/store";
import { MemberAvatar } from "./avatar";

export function PageShell({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div id={id} className={cn("mx-auto w-full max-w-[1440px] px-4 sm:px-6 md:px-8", className)}>
      {children}
    </div>
  );
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[11px] uppercase tracking-[0.3em] text-muted-foreground", className)}>
      {children}
    </p>
  );
}

export function PageHead({
  kicker,
  title,
  description,
  actions,
  className,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-5 border-b border-border pb-8 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="min-w-0 max-w-2xl">
        {kicker ? <Kicker>{kicker}</Kicker> : null}
        <h1 className="mt-2 font-serif text-3xl leading-tight sm:text-4xl md:text-5xl">{title}</h1>
        {description ? (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionHead({
  title,
  hint,
  action,
  className,
}: {
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="font-serif text-2xl leading-tight sm:text-3xl">{title}</h2>
        {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center border border-dashed border-border bg-card/60 px-6 py-14 text-center",
        className,
      )}
    >
      {icon ? <div className="text-accent">{icon}</div> : null}
      <p className="mt-3 font-serif text-xl">{title}</p>
      {body ? <p className="mt-2 max-w-md text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Tag({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "gold" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-[0.12em]",
        tone === "gold"
          ? "bg-accent/15 text-accent-foreground ring-1 ring-accent/40"
          : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function DemoNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[11px] leading-relaxed text-muted-foreground/80", className)}>
      {children}
    </p>
  );
}

/** Shimmer placeholder for loading imagery. Honors prefers-reduced-motion. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse motion-reduce:animate-none bg-muted/70",
        className,
      )}
    />
  );
}

/**
 * Wraps an <img> with a skeleton that fills the box until the image loads, so
 * R2 covers don't flash an empty colored rectangle. `className` (aspect ratio,
 * hover scale, etc.) is applied to the wrapper so it behaves like the old <img>.
 */
function SmartImage({
  src,
  alt,
  className,
  priority,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean | undefined;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={cn("relative block overflow-hidden", className)}>
      {!loaded && <Skeleton className="absolute inset-0 z-10" />}
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={cn(
          "block h-full w-full object-cover transition-opacity duration-500",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </span>
  );
}

export function HandNote({
  children,
  className,
  rotate = "-2deg",
}: {
  children: ReactNode;
  className?: string;
  rotate?: string;
}) {
  return (
    <p
      style={{ rotate }}
      className={cn(
        "bg-paper px-5 py-4 font-hand text-xl leading-snug text-ink shadow-[var(--shadow-photo)]",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Photo({
  src,
  alt,
  className,
  imgClassName,
  caption,
  rotate,
  priority,
  revealDelayMs,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  caption?: string;
  rotate?: string;
  priority?: boolean;
  /** When set, the print joins the scroll reveal with this stagger delay. */
  revealDelayMs?: number;
}) {
  const style: Record<string, string> = {};
  if (rotate) style["rotate"] = rotate;
  if (revealDelayMs !== undefined) style["--reveal-delay"] = `${revealDelayMs}ms`;

  return (
    <figure
      style={Object.keys(style).length ? (style as CSSProperties) : undefined}
      data-reveal={revealDelayMs === undefined ? undefined : ""}
      className={cn("photo-print bg-card p-1.5 shadow-[var(--shadow-photo)]", className)}
    >
      <SmartImage
        src={src}
        alt={alt}
        priority={priority}
        className={cn("w-full", imgClassName)}
      />
      {caption ? (
        <figcaption className="px-1 pb-0.5 pt-2 text-center font-hand text-base text-ink/80">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function MemoryCard({
  memory,
  showAdded,
  className,
  revealIndex,
}: {
  memory: Memory;
  showAdded?: boolean;
  className?: string;
  /** Position in its grid — drives the stagger of the scroll reveal. */
  revealIndex?: number;
}) {
  const { state } = useStore();
  return (
    <Link
      to="/classes/$classId/memories/$memoryId"
      params={{ classId: memory.classId, memoryId: memory.id }}
      className={cn("group block", className)}
      data-reveal={revealIndex === undefined ? undefined : ""}
      style={revealIndex ? revealDelay(revealIndex) : undefined}
    >
      <div className="overflow-hidden bg-muted">
        {memory.cover ? (
          <SmartImage
            src={memory.cover}
            alt={memory.title}
            className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid aspect-[4/5] w-full place-items-center bg-secondary px-4 text-center font-serif text-lg text-muted-foreground">
            {memory.title}
          </div>
        )}
      </div>
      <p className="mt-3 font-serif text-lg leading-snug group-hover:underline group-hover:decoration-accent group-hover:underline-offset-4">
        {memory.title}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {formatDate(memory.eventDate)}
        {showAdded ? ` · added ${formatDate(memory.createdAt)}` : ""}
      </p>
      <div className="mt-2 flex items-center gap-3">
        <MemberAvatar id={memory.participantIds[0] ?? state.currentUserId} className="h-6 w-6 text-[10px]" />
        <span className="text-xs text-muted-foreground">
          {storyCount(memory)} {storyCount(memory) === 1 ? "story" : "stories"} ·{" "}
          {photoCount(memory)} {photoCount(memory) === 1 ? "photo" : "photos"}
        </span>
      </div>
    </Link>
  );
}
