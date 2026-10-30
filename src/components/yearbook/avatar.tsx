import { cn } from "@/lib/utils";
import { memberById } from "@/lib/yearbook-data";

const tones = [
  "bg-chart-1 text-accent-foreground",
  "bg-chart-2 text-primary-foreground",
  "bg-chart-3 text-primary-foreground",
  "bg-chart-4 text-primary-foreground",
  "bg-chart-5 text-primary-foreground",
];

export function MemberAvatar({ id, className }: { id: string; className?: string }) {
  const m = memberById(id);
  const initials = (m?.name ?? "?")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      title={m?.name}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-card text-xs font-semibold",
        tones[((m?.tone ?? 1) - 1) % tones.length],
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function AvatarStack({ ids, extra }: { ids: string[]; extra?: number }) {
  return (
    <div className="flex -space-x-2">
      {ids.map((id) => (
        <MemberAvatar key={id} id={id} />
      ))}
      {extra && extra > 0 ? (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-card bg-primary text-xs font-semibold text-primary-foreground">
          +{extra}
        </span>
      ) : null}
    </div>
  );
}
