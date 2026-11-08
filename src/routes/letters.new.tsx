import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, Lock, PenLine, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { MemberAvatar } from "@/components/yearbook/avatar";
import { DemoNote, EmptyState, Kicker, PageShell } from "@/components/yearbook/ui";
import { classesOfMember, membersOfClass, useStore } from "@/lib/store";
import { addDaysUtc, addYearsUtc, formatDate, todayIso } from "@/lib/format";

const DRAFT_KEY = "oy_letter_draft";

export const Route = createFileRoute("/letters/new")({
  validateSearch: (search: Record<string, unknown>): {
    classId?: string | undefined;
    to?: string | undefined;
  } => ({
    classId: typeof search["classId"] === "string" ? search["classId"] : undefined,
    to: typeof search["to"] === "string" ? search["to"] : undefined,
  }),
  head: () => ({
    meta: [
    { name: "robots", content: "noindex" },
      { title: "Write a future letter | OurYearbook" },
      {
        name: "description",
        content: "Write to a classmate today and choose the day the letter unlocks.",
      },
    ],
  }),
  component: gate("Writing a letter", NewLetter),
});

const inYears = (n: number) => addYearsUtc(todayIso(), n);

type FormErrors = { to?: string; body?: string; openAt?: string };

function NewLetter() {
  const { classId: initialClassId, to: initialTo } = Route.useSearch();
  const { state, me, actions } = useStore();
  const navigate = useNavigate();

  const myClasses = classesOfMember(state, me.id);
  const [classId, setClassId] = useState(initialClassId ?? myClasses[0]?.id ?? "");
  const book = myClasses.find((c) => c.id === classId);
  const classmates = useMemo(
    () => (book ? membersOfClass(state, book.id) : []),
    [state, book],
  );

  const [toId, setToId] = useState(initialTo ?? "");
  const [body, setBody] = useState("");
  const [openAt, setOpenAt] = useState(inYears(5));
  const [tellRecipient, setTellRecipient] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ------------------------- draft restore -------------------------- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        classId?: string;
        toId?: string;
        body?: string;
        openAt?: string;
        tellRecipient?: boolean;
        savedAt?: string;
      };
      if (!draft.body?.trim()) return;
      // URL params override draft
      setClassId((prev) => initialClassId ?? draft.classId ?? prev);
      setToId((prev) => initialTo ?? draft.toId ?? prev);
      setBody(draft.body ?? "");
      if (draft.openAt) setOpenAt(draft.openAt);
      if (typeof draft.tellRecipient === "boolean") setTellRecipient(draft.tellRecipient);
      setHasDraft(true);
      toast("Draft restored", { description: `Saved ${formatDate(draft.savedAt ?? todayIso())}.` });
    } catch {
      // ignore corrupt draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------------------------- draft save ---------------------------- */
  const saveDraft = () => {
    const draft = {
      classId,
      toId,
      body,
      openAt,
      tellRecipient,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  };

  useEffect(() => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      if (body.trim().length >= 3) saveDraft();
    }, 1200);
    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current);
    };
  }, [classId, toId, body, openAt, tellRecipient]);

  /* ---------------------- beforeunload guard ------------------------ */
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (body.trim().length >= 3) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [body]);

  /* --------------------------- clear draft -------------------------- */
  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setHasDraft(false);
  };

  if (myClasses.length === 0) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            title="Join a class first"
            body="Future letters are written inside a class — you need at least one classmate to write to."
            action={
              <Button asChild>
                <Link to="/classes/new">Create a class</Link>
              </Button>
            }
          />
        </PageShell>
      </main>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: FormErrors = {};
    if (!toId) next.to = "Choose who this letter is for.";
    if (body.trim().length < 10) next.body = "Write at least a couple of sentences.";
    if (!openAt) next.openAt = "Choose the date it should unlock.";
    else if (openAt <= todayIso()) next.openAt = "Pick a date in the future — that's the whole point.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    const id = await actions.createLetter({
      classId,
      toId,
      body: body.trim(),
      openAt,
      tellRecipient,
    });
    setSaving(false);
    if (!id) return;
    clearDraft();
    toast("Letter sealed. It will open on the date you chose.");
    navigate({ to: "/letters" });
  };

  const recipient = classmates.find((m) => m.id === toId);

  return (
    <main className="pb-20">
      <PageShell className="max-w-3xl pt-8 md:pt-10">
        <Link to="/letters" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> The letter box
        </Link>

        <div className="mt-6">
          <Kicker>New letter</Kicker>
          <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Write to the future</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Nobody reads this until the date you pick — not even you. Choose a day far enough away
            that it will feel like a surprise.
          </p>
        </div>

        <form onSubmit={submit} className="mt-10 space-y-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="class">Class</Label>
              <select
                id="class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setToId("");
                }}
                className="mt-1.5 h-9 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                {myClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.school} · Class of {c.classOf}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="openAt">Opens on</Label>
              <Input
                id="openAt"
                type="date"
                value={openAt}
                min={addDaysUtc(todayIso(), 1)}
                onChange={(e) => setOpenAt(e.target.value)}
                className="mt-1.5"
                aria-invalid={Boolean(errors.openAt)}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[1, 3, 5, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setOpenAt(inYears(n))}
                    className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    in {n} {n === 1 ? "year" : "years"}
                  </button>
                ))}
              </div>
              {errors.openAt ? <p className="mt-1.5 text-xs text-destructive">{errors.openAt}</p> : null}
              <p className="mt-1.5 text-xs text-muted-foreground">
                Opening dates are UTC calendar days — the letter unlocks as soon as that UTC day
                begins, wherever you are.
              </p>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">To</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {classmates.map((m) => {
                const on = toId === m.id;
                const isMe = m.id === me.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setToId(m.id)}
                    aria-pressed={on}
                    className={
                      on
                        ? "flex items-center gap-2 rounded-full border border-primary bg-primary/10 py-1 pl-1 pr-3 text-sm"
                        : "flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-3 text-sm text-muted-foreground hover:border-foreground/30"
                    }
                  >
                    <MemberAvatar id={m.id} className="h-6 w-6 text-[10px]" />
                    {m.name}
                    {isMe ? <span className="text-[10px] text-muted-foreground">(you)</span> : null}
                  </button>
                );
              })}
            </div>
            {errors.to ? <p className="mt-2 text-xs text-destructive">{errors.to}</p> : null}
          </fieldset>

          <div>
            <Label htmlFor="body">The letter</Label>
            <Textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                recipient
                  ? `Dear ${recipient.name.split(" ")[0]}, by the time you read this…`
                  : "Dear…"
              }
              className="mt-1.5 min-h-56 font-serif text-base leading-relaxed"
              aria-invalid={Boolean(errors.body)}
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>{body.trim().length} characters</span>
              {errors.body ? <span className="text-destructive">{errors.body}</span> : null}
            </div>
          </div>

          <label className="flex items-start gap-3 border border-border bg-card p-4 text-sm">
            <input
              type="checkbox"
              checked={tellRecipient}
              onChange={(e) => setTellRecipient(e.target.checked)}
              className="mt-1 accent-[var(--color-primary)]"
            />
            <span>
              Tell {recipient ? recipient.name.split(" ")[0] : "them"} a letter is waiting
              <span className="mt-0.5 block text-xs text-muted-foreground">
                They'll see a sealed envelope and the opening date, never the words. Turn this off
                and the letter stays hidden until its opening date.
              </span>
            </span>
          </label>

          <div className="border border-border bg-paper p-5">
            <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              <Lock className="h-3 w-3" /> Envelope preview
            </p>
            <p className="mt-2 font-serif text-lg">
              To {recipient?.name ?? "—"} · opens {openAt ? formatDate(openAt) : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Sealed {formatDate(state.demoNow)} · from {me.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button type="submit" size="lg" disabled={saving}>
              <Send /> {saving ? "Sealing…" : "Seal and send"}
            </Button>
            <Button asChild variant="ghost">
              <Link to="/letters">Cancel</Link>
            </Button>
            {hasDraft || body.trim().length >= 3 ? (
              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => {
                  clearDraft();
                  setBody("");
                  setToId("");
                  setOpenAt(inYears(5));
                  setTellRecipient(true);
                  toast("Draft discarded.");
                }}
              >
                Discard draft
              </Button>
            ) : null}
          </div>

          <DemoNote>
            The letter is stored sealed and the text never leaves the server until it unlocks. You
            can withdraw it from the letter box until then; after that it belongs to the recipient.
          </DemoNote>
        </form>

        <div className="mt-12 flex items-start gap-3 border-t border-border pt-6 text-sm text-muted-foreground">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p>
            Wondering what a sealed letter looks like?{" "}
            <Link to="/letters" className="text-primary underline underline-offset-4">
              Open the letter box
            </Link>{" "}
            — sealed letters show only who wrote them and the opening date until that day arrives.
          </p>
        </div>
      </PageShell>
    </main>
  );
}
