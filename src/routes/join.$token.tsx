import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Lock, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarStack } from "@/components/yearbook/avatar";
import { DemoNote, EmptyState, PageShell } from "@/components/yearbook/ui";
import { membersOfClass, memoriesOfClass, useStore } from "@/lib/store";
import { plural } from "@/lib/format";

export const Route = createFileRoute("/join/$token")({
  head: () => ({
    meta: [
      { title: "You're invited | OurYearbook" },
      { name: "description", content: "Join your class yearbook with an invite link." },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { token } = Route.useParams();
  const { state, me, actions } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState(me.name);
  const [joining, setJoining] = useState(false);

  const norm = token.trim().split("/").filter(Boolean).pop() ?? token;
  const book = state.classes.find(
    (c) => c.inviteToken === norm || c.id === norm || norm.includes(c.id),
  );

  if (!book) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
            title="This invite doesn't work"
            body="The link may have expired or been revoked. Ask the classmate who invited you for a fresh one."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link to="/classes">Go to my classes</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/classes/new">Create a class instead</Link>
                </Button>
              </div>
            }
          />
        </PageShell>
      </main>
    );
  }

  const members = membersOfClass(state, book.id);
  const memories = memoriesOfClass(state, book.id);
  const already = members.some((m) => m.id === me.id);

  const join = () => {
    setJoining(true);
    actions.updateProfile({ name: name.trim() || me.name });
    const id = actions.joinClass(book.inviteToken);
    if (!id) {
      setJoining(false);
      toast("That invite no longer works.");
      return;
    }
    toast(`You joined ${book.school} · Class of ${book.classOf}.`);
    navigate({ to: "/classes/$classId", params: { classId: id } });
  };

  return (
    <main className="pb-20">
      <section className="relative isolate overflow-hidden">
        <img src={book.cover} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#11170e]/88 via-[#11170e]/55 to-[#11170e]/25" />
        <PageShell className="flex min-h-[420px] flex-col justify-end pb-10 pt-16 text-[#f6f1e6]">
          <p className="text-[11px] uppercase tracking-[0.34em] text-[#f6f1e6]/70">You're invited</p>
          <h1 className="mt-3 max-w-2xl font-serif text-4xl italic leading-tight md:text-6xl">
            {book.title}
          </h1>
          <p className="mt-3 font-serif text-xl">
            {book.school} · Class of {book.classOf}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
            <AvatarStack ids={members.slice(0, 6).map((m) => m.id)} />
            <span>
              {plural(members.length, "classmate")} · {plural(memories.length, "memory", "memories")}
            </span>
          </div>
        </PageShell>
      </section>

      <PageShell className="max-w-2xl py-12">
        {already ? (
          <div className="border border-border bg-card p-8">
            <p className="font-serif text-2xl">You're already in this class</p>
            <p className="mt-2 text-sm text-muted-foreground">
              This invite belongs to a book you already joined. Nothing else to accept.
            </p>
            <Button asChild className="mt-5">
              <Link to="/classes/$classId" params={{ classId: book.id }}>
                Open the yearbook <ArrowRight />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="border border-border bg-card p-8">
            <h2 className="font-serif text-2xl">Join as {me.name}?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              You'll be able to read every page, add your own memories and sign your side of each
              story. Nothing you add is visible outside this class.
            </p>
            <div className="mt-5 max-w-sm">
              <Label htmlFor="join-name">Name your classmates will see</Label>
              <Input
                id="join-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={join} disabled={joining}>
                <Users /> Join the class
              </Button>
              <Button asChild variant="ghost">
                <Link to="/classes/$classId" params={{ classId: book.id }}>
                  Look around first
                </Link>
              </Button>
            </div>
          </div>
        )}

        <DemoNote className="mt-6">
          Demo: joining adds you to the class in this browser only. In production the invite is a
          signed token, expires, and can be revoked by the class owner.
        </DemoNote>
      </PageShell>
    </main>
  );
}
