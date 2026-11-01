import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useState } from "react";
import { ArrowRight, CalendarHeart, Link2, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AvatarStack } from "@/components/yearbook/avatar";
import {
  DemoNote,
  EmptyState,
  HandNote,
  Kicker,
  MemoryCard,
  PageHead,
  PageShell,
  SectionHead,
} from "@/components/yearbook/ui";
import {
  anniversaryMemories,
  classesOfMember,
  membersOfClass,
  memoriesOfClass,
  recentlyAdded,
  useStore,
} from "@/lib/store";
import { formatDate, monthLong, plural } from "@/lib/format";

export const Route = createFileRoute("/classes/")({
  head: () => ({
    meta: [
    { name: "robots", content: "noindex" },
      { title: "My classes | OurYearbook" },
      {
        name: "description",
        content: "Every class yearbook you belong to, the newest pages, and what happened this month.",
      },
    ],
  }),
  component: gate("Your class list", MyClasses),
});

function MyClasses() {
  const { state, me, actions } = useStore();
  const navigate = useNavigate();
  const [joinOpen, setJoinOpen] = useState(false);
  const [token, setToken] = useState("");
  const [joinError, setJoinError] = useState("");

  const myClasses = classesOfMember(state, me.id);
  const recent = myClasses
    .flatMap((c) => recentlyAdded(state, c.id, 5))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  const anniversaries = myClasses.flatMap((c) => anniversaryMemories(state, c.id));

  const join = async () => {
    const id = await actions.joinClass(token.trim());
    if (!id) {
      setJoinError("That invite link doesn't match a class. Try the demo link below.");
      return;
    }
    setJoinError("");
    setJoinOpen(false);
    setToken("");
    toast("You joined the class.");
    navigate({ to: "/classes/$classId", params: { classId: id } });
  };

  return (
    <main className="pb-16">
      <PageShell className="pt-10 md:pt-14">
        <PageHead
          kicker={`Signed in as ${me.name}`}
          title="My classes"
          description="Each class keeps its own book. Memories, classmates and letters never mix between them."
          actions={
            <>
              <Button variant="outline" onClick={() => setJoinOpen(true)}>
                <Link2 /> Join with invite
              </Button>
              <Button asChild>
                <Link to="/classes/new">
                  <Plus /> Create a class
                </Link>
              </Button>
            </>
          }
        />

        {myClasses.length === 0 ? (
          <EmptyState
            className="mt-10"
            icon={<Sparkles className="h-7 w-7" strokeWidth={1.5} />}
            title="No books on your shelf yet"
            body="Create a class space for your school and graduation year, or open an invite link from a classmate."
            action={
              <Button asChild>
                <Link to="/classes/new">Create your first class</Link>
              </Button>
            }
          />
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            <div className="space-y-6">
              {myClasses.map((c) => {
                const members = membersOfClass(state, c.id);
                const memories = memoriesOfClass(state, c.id);
                const latest = [...memories].sort((a, b) =>
                  b.createdAt.localeCompare(a.createdAt),
                )[0];
                return (
                  <Link
                    key={c.id}
                    to="/classes/$classId"
                    params={{ classId: c.id }}
                    className="group grid overflow-hidden border border-border bg-card sm:grid-cols-[240px_1fr]"
                  >
                    <div className="relative aspect-[4/3] sm:aspect-auto">
                      <img
                        src={c.cover}
                        alt={`${c.school} class photo`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-col justify-between p-6">
                      <div>
                        <Kicker>{c.privacy === "invite-only" ? "Invite only" : "Classmates only"}</Kicker>
                        <h2 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">{c.title}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {c.school} · Class of {c.classOf}
                        </p>
                      </div>
                      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
                        <span className="flex items-center gap-2">
                          <AvatarStack ids={members.slice(0, 4).map((m) => m.id)} linked={false} />
                          <span className="text-muted-foreground">{plural(members.length, "classmate")}</span>
                        </span>
                        <span className="text-muted-foreground">{plural(memories.length, "memory", "memories")}</span>
                      </div>
                      <p className="mt-4 text-xs text-muted-foreground">
                        {latest
                          ? `Last page added ${formatDate(latest.createdAt)} · ${latest.title}`
                          : "No pages yet — add the first memory."}
                      </p>
                    </div>
                  </Link>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-4 border border-dashed border-border px-6 py-5">
                <div>
                  <p className="font-serif text-lg">Starting a second class?</p>
                  <p className="text-sm text-muted-foreground">
                    University, a different school, a club — each gets its own book and its own invite link.
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link to="/classes/new">Create a class</Link>
                </Button>
              </div>
            </div>

            <aside className="space-y-6">
              <div className="border border-border bg-card p-6">
                <p className="flex items-center gap-2 font-medium">
                  <CalendarHeart className="h-4 w-4 text-accent" /> This month in your class
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Anniversary look-back for {monthLong(state.demoNow)} — demo time is{" "}
                  {formatDate(state.demoNow)}.
                </p>
                {anniversaries.length ? (
                  <ul className="mt-4 space-y-4">
                    {anniversaries.slice(0, 3).map((m) => (
                      <li key={m.id}>
                        <Link
                          to="/classes/$classId/memories/$memoryId"
                          params={{ classId: m.classId, memoryId: m.id }}
                          className="group flex gap-3"
                        >
                          <img src={m.cover} alt="" className="h-14 w-20 shrink-0 object-cover" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium group-hover:underline">
                              {m.title}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {formatDate(m.eventDate)}
                            </span>
                            <span className="mt-1 inline-flex items-center gap-1 text-xs text-primary">
                              Relive this memory <ArrowRight className="h-3 w-3" />
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Nothing from {monthLong(state.demoNow)} yet. New anniversaries appear here on their own.
                  </p>
                )}
              </div>

              <div className="border border-border bg-card p-6">
                <p className="font-medium">Future letters</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {state.letters.filter((l) => l.toId === me.id && !l.revokedAt).length} letters in your box,{" "}
                  {state.letters.filter((l) => l.toId === me.id && l.openAt.slice(0, 10) > state.demoNow).length} still sealed.
                </p>
                <Button asChild variant="outline" className="mt-4 w-full">
                  <Link to="/letters">Open the letter box</Link>
                </Button>
              </div>

              <HandNote rotate="1.2deg">
                A class book is only as good as the second person who adds to it.
              </HandNote>
            </aside>
          </div>
        )}

        {recent.length > 0 ? (
          <section className="mt-16">
            <SectionHead
              title="Recently added"
              hint="Newest uploads across all your classes — each one stays in the year it happened."
              action={
                myClasses[0] ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/classes/$classId" params={{ classId: myClasses[0].id }}>
                      Open the book <ArrowRight />
                    </Link>
                  </Button>
                ) : null
              }
            />
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((m) => (
                <MemoryCard key={m.id} memory={m} showAdded />
              ))}
            </div>
          </section>
        ) : null}

        <DemoNote className="mt-12 max-w-2xl">
          Everything you add is written to the class book in Cloudflare D1 and visible to everyone
          in the class. Photos go to R2. Email reminders are the one thing still switched off.
        </DemoNote>
      </PageShell>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Join a class</DialogTitle>
            <DialogDescription>
              Paste the invite link a classmate sent you. In this demo, any token containing
              “riverside” works.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="invite">Invite link or token</Label>
            <Input
              id="invite"
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setJoinError("");
              }}
              placeholder="https://ouryearbook.app/join/…"
            />
            {joinError ? <p className="text-xs text-destructive">{joinError}</p> : null}
            <button
              type="button"
              className="text-xs text-primary underline underline-offset-4"
              onClick={() => {
                setToken("riverside-2023-invite");
                setJoinError("");
              }}
            >
              Use the sample invite instead
            </button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setJoinOpen(false)}>
              Cancel
            </Button>
            <Button onClick={join} disabled={!token.trim()}>
              Join class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
