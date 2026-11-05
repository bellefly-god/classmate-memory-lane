import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";

const tones = [
  "bg-chart-1 text-accent-foreground",
  "bg-chart-2 text-primary-foreground",
  "bg-chart-3 text-primary-foreground",
  "bg-chart-4 text-primary-foreground",
  "bg-chart-5 text-primary-foreground",
];

const initialsOf = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function MemberAvatar({
  id,
  className,
  ring = true,
}: {
  id: string;
  className?: string;
  ring?: boolean;
}) {
  const { state } = useStore();
  const m = state.members.find((x) => x.id === id);
  const avatar = m?.avatar;
  return (
    <span
      title={m?.name}
      aria-label={m?.name}
      className={cn(
        "relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold",
        ring && "border-2 border-card",
        !avatar && tones[((m?.tone ?? 1) - 1) % tones.length],
        className,
      )}
    >
      {avatar ? (
        <img src={avatar} alt={m?.name ?? ""} className="h-full w-full object-cover" />
      ) : (
        initialsOf(m?.name ?? "?")
      )}
    </span>
  );
}

export function AvatarStack({
  ids,
  extra,
  className,
  linked = true,
}: {
  ids: string[];
  extra?: number;
  className?: string;
  linked?: boolean;
}) {
  return (
    <div className={cn("flex -space-x-2", className)}>
      {ids.map((id) =>
        linked ? (
          <Link
            key={id}
            to="/members/$memberId"
            params={{ memberId: id }}
            className="transition-transform hover:-translate-y-0.5"
          >
            <MemberAvatar id={id} />
          </Link>
        ) : (
          <MemberAvatar key={id} id={id} />
        ),
      )}
      {extra && extra > 0 ? (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-card bg-primary text-xs font-semibold text-primary-foreground">
          +{extra}
        </span>
      ) : null}
    </div>
  );
}
