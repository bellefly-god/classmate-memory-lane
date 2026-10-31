import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Clock, Flag, Lock, MailOpen, Pencil, PenLine, ShieldOff, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DemoNote, EmptyState, Kicker, PageShell, SectionHead } from "@/components/yearbook/ui";
import { MemberAvatar } from "@/components/yearbook/avatar";
import { classById, inboxLetters, isUnlocked, memberById, sentLetters, useStore } from "@/lib/store";
import { formatDate, humanCountdown, plural } from "@/lib/format";
import type { FutureLetter } from "@/lib/yearbook-data";

export const Route = createFileRoute("/letters/")({
  head: () => ({
    meta: [
      { title: "Future letters | OurYearbook" },
      {
        name: "description",
        content: "Letters written to classmates that stay sealed until the date you chose.",
      },
    ],
  }),
  component: LettersPage,
});

function LettersPage() {
  const { state, me, actions } = useStore();
  const [openLetter, setOpenLetter] = useState<FutureLetter | null>(null);
  const [editing, setEditing] = useState<FutureLetter | null>(null);
  const [draftBody, setDraftBody] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [draftTell, setDraftTell] = useState(true);
  const [clock, setClock] = useState(state.demoNow);

  const inbox = inboxLetters(state, me.id);
  const sent = sentLetters(state, me.id);
  const sealed = inbox.filter((l) => !isUnlocked(l, state.demoNow));
  const opened = inbox.filter((l) => isUnlocked(l, state.demoNow));

  const read = (letter: FutureLetter) => {
    setOpenLetter(letter);
    if (!letter.readAt) actions.markLetterRead(letter.id);
  };

  const startEdit = (letter: FutureLetter) => {
    setDraftBody(letter.body);
    setDraftDate(letter.openAt);
    setDraftTell(letter.tellRecipient);
    setEditing(letter);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (draftBody.trim().length < 10) {
      toast("Keep at least a couple of sentences.");
      return;
    }
    if (draftDate <= state.demoNow) {
      toast("The opening date has to stay in the future.");
      return;
    }
    actions.updateLetter(editing.id, {
      body: draftBody.trim(),
      openAt: draftDate,
      tellRecipient: draftTell,
    });
    setEditing(null);
    toast("Letter updated. It is still sealed.");
  };

  return (
    <main className="pb-20">
      <PageShell className="pt-10 md:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-8">
          <div>
            <Kicker>The letter box</Kicker>
            <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Future letters</h1>
            <p className="mt-3 max-w-xl text-muted-foreground">
              Letters your classmates wrote to you that haven't opened yet — and the ones you're
              keeping for them. A letter only reveals its words on its own date.
            </p>
          </div>
          <Button asChild>
            <Link to="/letters/new">
              <PenLine /> Write a letter
            </Link>
          </Button>
        </div>

        {/* Demo clock */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border border-dashed border-border bg-card/60 px-4 py-3">
          <Clock className="h-4 w-4 text-accent" />
          <p className="text-sm">
            Demo clock: <span className="font-medium">{formatDate(state.demoNow)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={clock}
              onChange={(e) => setClock(e.target.value)}
              className="h-8 w-40"
              aria-label="Simulated date"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!clock) return;
                actions.setDemoNow(clock);
                toast(`Demo clock moved to ${formatDate(clock)}.`);
              }}
            >
              Move the clock
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                actions.setDemoNow("2026-10-30");
                setClock("2026-10-30");
                toast("Demo clock reset to Oct 30, 2026.");
              }}
            >
              Reset
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Real emails aren't sent in this prototype; moving the clock only changes the UI.
          </p>
        </div>

        <section className="mt-12">
          <SectionHead
            title="Waiting for you"
            hint={`${plural(sealed.length, "sealed letter")} · ${plural(opened.length, "opened letter")}`}
          />
          {inbox.length === 0 ? (
            <EmptyState
              className="mt-5"
              icon={<MailOpen className="h-7 w-7" strokeWidth={1.5} />}
              title="Your letter box is empty"
              body="Classmates can write to you and set a date for it to open. You'll see the envelope here — never the words."
              action={
                <Button asChild variant="outline">
                  <Link to="/letters/new">Write the first one</Link>
                </Button>
              }
            />
          ) : (
            <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {sealed.map((l) => {
                const from = memberById(state, l.fromId);
                const book = classById(state, l.classId);
                return (
                  <article key={l.id} className="relative border border-border bg-card p-6">
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        <Lock className="h-3 w-3" /> Sealed
                      </span>
                      <span className="text-[11px] text-muted-foreground">{book?.school}</span>
                    </div>
                    <div className="mt-5 flex items-center gap-3">
                      <MemberAvatar id={l.fromId} className="h-10 w-10" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{from?.name ?? "A classmate"}</p>
                        <p className="text-xs text-muted-foreground">
                          wrote to you · {formatDate(l.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-5 h-16 border-y border-dashed border-border bg-[repeating-linear-gradient(135deg,transparent,transparent_7px,var(--color-muted)_7px,var(--color-muted)_8px)]" />
                    <p className="mt-4 font-serif text-lg">{humanCountdown(l.openAt, state.demoNow)}</p>
                    <p className="text-xs text-muted-foreground">Unlocks {formatDate(l.openAt)}</p>
                    <div className="mt-4 flex gap-3 text-xs text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => toast("Blocked this sender (demo).")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <ShieldOff className="h-3 w-3" /> Block
                      </button>
                      <button
                        type="button"
                        onClick={() => toast("Reported to the class owner (demo).")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <Flag className="h-3 w-3" /> Report
                      </button>
                    </div>
                  </article>
                );
              })}

              {opened.map((l) => {
                const from = memberById(state, l.fromId);
                return (
                  <article key={l.id} className="relative border border-accent/60 bg-[#fbf7ee] p-6 shadow-[var(--shadow-photo)]">
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-accent-foreground">
                        <MailOpen className="h-3 w-3" /> Opened
                      </span>
                      {!l.readAt ? (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                          New
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-5 flex items-center gap-3">
                      <MemberAvatar id={l.fromId} className="h-10 w-10" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{from?.name ?? "A classmate"}</p>
                        <p className="text-xs text-muted-foreground">
                          opened {formatDate(l.openAt)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 line-clamp-3 font-serif text-lg leading-relaxed">{l.body}</p>
                    <Button size="sm" className="mt-4" onClick={() => read(l)}>
                      <MailOpen /> Open letter
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-16">
          <SectionHead
            title="Letters you're keeping"
            hint="You can edit or withdraw a letter until the moment it unlocks."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/letters/new">
                  <PenLine /> Write another
                </Link>
              </Button>
            }
          />
          {sent.length === 0 ? (
            <EmptyState
              className="mt-5"
              title="You haven't written one yet"
              body="Pick a classmate, write something they'll want to read in five years, and choose the day it opens."
              action={
                <Button asChild>
                  <Link to="/letters/new">Write a future letter</Link>
                </Button>
              }
            />
          ) : (
            <ul className="mt-6 divide-y divide-border border border-border bg-card">
              {sent.map((l) => {
                const to = memberById(state, l.toId);
                const unlocked = isUnlocked(l, state.demoNow);
                return (
                  <li key={l.id} className="flex flex-wrap items-center gap-4 p-5">
                    <MemberAvatar id={l.toId} className="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">To {to?.name ?? "a classmate"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {l.revokedAt
                          ? `Withdrawn ${formatDate(l.revokedAt)}`
                          : unlocked
                            ? `Unlocked ${formatDate(l.openAt)} — ${l.readAt ? "read" : "not read yet"}`
                            : `${humanCountdown(l.openAt, state.demoNow)} · ${formatDate(l.openAt)}`}
                      </p>
                    </div>
                    {!l.revokedAt && !unlocked ? (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => startEdit(l)}>
                          <Pencil /> Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            actions.revokeLetter(l.id);
                            toast("Letter withdrawn before it opened.");
                          }}
                        >
                          <Undo2 /> Withdraw
                        </Button>
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <DemoNote className="mt-10 max-w-2xl">
          Demo: sealed letters hide their body entirely, exactly as they would in production. Real
          delivery (email reminders, unlock jobs, unsubscribe logs) is not part of this prototype —
          move the demo clock above to preview both states.
        </DemoNote>
      </PageShell>

      <Dialog open={Boolean(openLetter)} onOpenChange={(v) => !v && setOpenLetter(null)}>
        <DialogContent className="max-w-lg bg-[#fbf7ee]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              From {openLetter ? memberById(state, openLetter.fromId)?.name : ""}
            </DialogTitle>
            <DialogDescription>
              Written {openLetter ? formatDate(openLetter.createdAt) : ""} · opened{" "}
              {openLetter ? formatDate(openLetter.openAt) : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-line font-serif text-lg leading-relaxed">
            {openLetter?.body}
          </p>
          <p className="mt-2 font-hand text-xl text-ink/70">— {openLetter ? memberById(state, openLetter.fromId)?.name : ""}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/members/$memberId" params={{ memberId: openLetter?.fromId ?? me.id }}>
                Visit their profile
              </Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpenLetter(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Edit your letter</DialogTitle>
            <DialogDescription>
              You can change the words and the opening date until the moment it unlocks. Nobody has
              read it yet.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <Label htmlFor="l-body">The letter</Label>
              <Textarea
                id="l-body"
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                className="mt-1.5 min-h-40 font-serif leading-relaxed"
              />
            </div>
            <div>
              <Label htmlFor="l-date">Opens on</Label>
              <Input
                id="l-date"
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={draftTell}
                onChange={(e) => setDraftTell(e.target.checked)}
                className="mt-1 accent-[var(--color-primary)]"
              />
              <span className="text-muted-foreground">
                Keep the sealed-envelope notice visible to the recipient
              </span>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save letter</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
