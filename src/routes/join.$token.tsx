import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Lock, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarStack } from "@/components/yearbook/avatar";
import { DemoNote, EmptyState, PageShell } from "@/components/yearbook/ui";
import { membersOfClass, memoriesOfClass, useStore } from "@/lib/store";
import { plural } from "@/lib/format";
import { PRIMARY_SAMPLE_ID } from "@/lib/sample-books";

type InvitePreview = {
  classId: string;
  title: string;
  school: string;
  classOf: number;
  cover: string;
  memberCount: number;
  memoryCount: number;
  expiresAt?: string;
};

export const Route = createFileRoute("/join/$token")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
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
  const [name, setName] = useState(state.signedIn ? me.name : "");
  const [joining, setJoining] = useState(false);
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined);

  const norm = token.trim().split("/").filter(Boolean).pop() ?? token;
  const known = state.classes.find((c) => c.inviteToken === norm);

  /**
   * A signed-in invitee isn't a member yet, so the class isn't in their
   * bootstrap. The token itself is the capability — ask the server what it
   * points at, and only expose the invite-card fields.
   */
  useEffect(() => {
    if (!state.signedIn || known) return;
    let cancelled = false;
    void (async () => {
      const { previewInviteFn } = await import("@/lib/api");
      const result = await previewInviteFn({ data: { token: norm } });
      if (!cancelled) setPreview(result.ok ? result.preview : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [state.signedIn, known, norm]);

  // An invite can only be read once we know who is accepting it.
  if (!state.signedIn) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <h1 className="font-serif text-4xl leading-tight">You're invited to a class book</h1>
          <p className="mt-3 text-muted-foreground">
            The book is private, so the invite only opens once we know who is accepting it.
          </p>
          <EmptyState
            className="mt-8"
            icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
            title="Sign in to accept this invite"
            body="Sign in — or create an account in a few seconds — and this invite will still be waiting."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link to="/auth" search={{ redirect: `/join/${norm}` }}>
                    Sign in or create an account
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/classes/$classId" params={{ classId: PRIMARY_SAMPLE_ID }}>
                    Browse a sample book
                  </Link>
                </Button>
              </div>
            }
          />
        </PageShell>
      </main>
    );
  }

  if (!known && preview === undefined) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <h1 className="font-serif text-4xl leading-tight">Checking your invite…</h1>
          <p className="mt-3 text-muted-foreground">One moment while we look up the class book.</p>
        </PageShell>
      </main>
    );
  }

  const card = known
    ? {
        classId: known.id,
        title: known.title,
        school: known.school,
        classOf: known.classOf,
        cover: known.cover,
        memberCount: membersOfClass(state, known.id).length,
        memoryCount: memoriesOfClass(state, known.id).length,
      }
    : preview;

  if (!card) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <h1 className="font-serif text-4xl leading-tight">This invite doesn't work</h1>
          <EmptyState
            className="mt-8"
            icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
            title="The link is expired or cancelled"
            body="Ask the classmate who invited you for a fresh one — the class owner can issue a new link in a click."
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

  const members = known ? membersOfClass(state, known.id) : [];
  const already = known ? members.some((m) => m.id === me.id) : false;

  const join = async () => {
    setJoining(true);
    if (name.trim() && name.trim() !== me.name) {
      actions.updateProfile({ name: name.trim() });
    }
    const id = await actions.joinClass(norm);
    setJoining(false);
    if (!id) {
      toast("That invite no longer works.");
      return;
    }
    toast(`You joined ${card.school} · Class of ${card.classOf}.`);
    navigate({ to: "/classes/$classId", params: { classId: id } });
  };

  return (
    <main className="pb-20">
      <section className="relative isolate overflow-hidden">
        <img src={card.cover} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#11170e]/88 via-[#11170e]/55 to-[#11170e]/25" />
        <PageShell className="flex min-h-[420px] flex-col justify-end pb-10 pt-16 text-[#f6f1e6]">
          <p className="text-[11px] uppercase tracking-[0.34em] text-[#f6f1e6]/70">You're invited</p>
          <h1 className="mt-3 max-w-2xl font-serif text-4xl italic leading-tight md:text-6xl">
            {card.title}
          </h1>
          <p className="mt-3 font-serif text-xl">
            {card.school} · Class of {card.classOf}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
            {members.length ? <AvatarStack ids={members.slice(0, 6).map((m) => m.id)} /> : null}
            <span>
              {plural(card.memberCount, "classmate")} ·{" "}
              {plural(card.memoryCount, "memory", "memories")}
            </span>
          </div>
        </PageShell>
      </section>

      <PageShell className="max-w-2xl py-12">
        {already ? (
          <div className="border border-border bg-card p-8">
            <h2 className="font-serif text-2xl">You're already in this class</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              This invite belongs to a book you already joined. Nothing else to accept.
            </p>
            <Button asChild className="mt-5">
              <Link to="/classes/$classId" params={{ classId: card.classId }}>
                Open the yearbook <ArrowRight />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="border border-border bg-card p-8">
            <h2 className="font-serif text-2xl">Join as {name.trim() || me.name}?</h2>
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
              {known ? (
                <Button asChild variant="ghost">
                  <Link to="/classes/$classId" params={{ classId: known.id }}>
                    Look around first
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        )}

        <DemoNote className="mt-6">
          Joining adds you to the class book straight away — the invite link is the only thing you
          need. Links expire after 90 days, and the class owner can cancel one at any time.
        </DemoNote>
      </PageShell>
    </main>
  );
}
