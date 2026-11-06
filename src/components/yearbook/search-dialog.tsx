import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/format";

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { state, me } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const classIds = state.memberships
    .filter((m) => m.memberId === me.id)
    .map((m) => m.classId);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return { memories: [], people: [] };
    const memories = state.memories
      .filter((m) => classIds.includes(m.classId))
      .filter((m) =>
        [m.title, m.location ?? "", m.tags.join(" "), m.stories.map((s) => s.text).join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
      .slice(0, 6);
    const people = state.members
      .filter((m) => classIds.some((id) => state.memberships.some((ms) => ms.classId === id && ms.memberId === m.id)))
      .filter((m) => m.name.toLowerCase().includes(term))
      .slice(0, 4);
    return { memories, people };
  }, [q, state, classIds]);

  const go = (fn: () => void) => {
    onOpenChange(false);
    setQ("");
    fn();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[12%] max-w-xl translate-y-0 gap-0 p-0">
        <DialogHeader className="border-b border-border px-4 py-3 text-left">
          <DialogTitle className="sr-only">Search your yearbook</DialogTitle>
          <DialogDescription className="sr-only">
            Search memories, places and classmates in your class yearbook.
          </DialogDescription>
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search memories, places, classmates…"
              className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!q.trim() ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Try “Big Sur”, “library”, “graduation” or a classmate's name.
            </p>
          ) : results.memories.length === 0 && results.people.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Nothing found for “{q}”. Memories only exist inside the classes you joined.
            </p>
          ) : (
            <>
              {results.memories.length > 0 ? (
                <div className="mb-2">
                  <p className="px-3 py-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                    Memories
                  </p>
                  {results.memories.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        go(() =>
                          navigate({
                            to: "/classes/$classId/memories/$memoryId",
                            params: { classId: m.classId, memoryId: m.id },
                          }),
                        )
                      }
                      className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left hover:bg-muted"
                    >
                      {m.cover ? (
                        <img src={m.cover} alt={m.title} className="h-10 w-14 shrink-0 object-cover" />
                      ) : null}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{m.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatDate(m.eventDate)}
                          {m.location ? ` · ${m.location}` : ""}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
              {results.people.length > 0 ? (
                <div>
                  <p className="px-3 py-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                    Classmates
                  </p>
                  {results.people.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go(() => navigate({ to: "/members/$memberId", params: { memberId: p.id } }))}
                      className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left hover:bg-muted"
                    >
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-xs font-semibold">
                        {p.name.split(" ").map((n) => n[0]).join("")}
                      </span>
                      <span className="text-sm">{p.name}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
