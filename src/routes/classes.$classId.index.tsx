import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  CalendarHeart,
  Camera,
  Check,
  Copy,
  Lock,
  Mail,
  RefreshCw,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { revealDelay } from "@/lib/reveal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  PageShell,
  Photo,
  SectionHead,
} from "@/components/yearbook/ui";
import {
  anniversaryMemories,
  chaptersOfClass,
  classById,
  membersOfClass,
  memoriesOfClass,
  memoriesOfYear,
  recentlyAdded,
  useStore,
  worthRevisiting,
} from "@/lib/store";
import { formatDate, monthLong, plural } from "@/lib/format";
import { SITE_URL, indexableSample, sampleBookUrl } from "@/lib/sample-books";

export const Route = createFileRoute("/classes/$classId/")({
  head: ({ params, matches }) => {
    const sample = indexableSample(params.classId, matches);

    // Real class books are private: never index them, and never leak a class id
    // into public metadata. Only the curated fictional books are crawlable.
    if (!sample) {
      return {
        meta: [
          { name: "robots", content: "noindex, nofollow" },
          { title: "Class yearbook | OurYearbook" },
          {
            name: "description",
            content: "A private digital yearbook shared by one class and its classmates.",
          },
          { property: "og:type", content: "website" },
        ],
      };
    }

    const title = `${sample.title} · ${sample.shortSchool} | OurYearbook`;
    const url = sampleBookUrl(sample);
    const image = `${SITE_URL}${sample.cover}`;
    return {
      meta: [
        { name: "robots", content: "index, follow" },
        { title },
        { name: "description", content: sample.description },
        { property: "og:type", content: "website" },
        { property: "og:title", content: title },
        { property: "og:description", content: sample.description },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "og:image:width", content: String(sample.coverWidth) },
        { property: "og:image:height", content: String(sample.coverHeight) },
        { property: "og:image:alt", content: `${sample.title} — ${sample.school}` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ClassHome,
});

function ClassHome() {
  const { classId } = Route.useParams();
  const { state, me, actions } = useStore();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const book = classById(state, classId);
  const isMember = state.memberships.some((m) => m.classId === classId && m.memberId === me.id);

  if (!book) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
            title="This yearbook isn't available"
            body="Either the link is wrong, or the class was removed. Only classmates with an invite can open a book."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link to="/classes">Back to my classes</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/classes/new">Create a class</Link>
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
  const recent = recentlyAdded(state, book.id, 3);
  const revisit = worthRevisiting(state, book.id);
  const anniversaries = anniversaryMemories(state, book.id);
  const chapters = chaptersOfClass(state, book.id);
  const inviteUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/join/${book.inviteToken}`;
  const isSample = Boolean(book.isSample);
  const canWrite = isMember && !isSample;
  const isOwner = state.memberships.some(
    (m) => m.classId === book.id && m.memberId === me.id && m.role === "owner",
  );
  const inviteDead =
    Boolean(book.inviteRevokedAt) ||
    Boolean(book.inviteExpiresAt && book.inviteExpiresAt < state.demoNow);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast("Invite link copied.");
    } catch {
      toast("Copy failed — select the link and copy it manually.");
    }
  };

  return (
    <main className="pb-20">
      {/* Cover */}
      <section className="relative isolate overflow-hidden">
        <img
          src={book.cover}
          alt={`${book.school} class photo`}
          className="cover-drift absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#11170e]/85 via-[#11170e]/45 to-[#11170e]/5" />
        <PageShell className="flex min-h-[520px] flex-col justify-end gap-6 pb-10 pt-16 text-[#f6f1e6] md:min-h-[620px] md:pb-14">
          <div className="max-w-xl animate-fade-up">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#f6f1e6]/70 sm:text-[11px] sm:tracking-[0.34em]">
              {isSample ? "A class yearbook · sample book" : "A class yearbook"}
            </p>
            <h1 className="mt-3 font-serif text-5xl italic leading-[1.02] md:text-7xl">{book.title}</h1>
            <p className="mt-4 font-serif text-2xl">{book.school}</p>
            <p className="font-serif text-xl text-[#f6f1e6]/90">Class of {book.classOf}</p>
            <p className="mt-4 font-hand text-2xl leading-tight text-[#f6f1e6]/90">
              Different paths, same memories.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <AvatarStack ids={members.slice(0, 5).map((m) => m.id)} extra={Math.max(members.length - 5, 0)} />
            <span className="text-sm">{plural(members.length, "classmate")}</span>
            <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
              {canWrite ? (
                <>
                  <Button
                    asChild
                    size="lg"
                    className="bg-accent text-accent-foreground hover:bg-accent/90"
                  >
                    <Link to="/classes/$classId/memories/new" params={{ classId: book.id }}>
                      <Camera /> Add a Memory
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-[#f6f1e6]/60 bg-transparent text-[#f6f1e6] hover:bg-[#f6f1e6]/10 hover:text-[#f6f1e6]"
                    onClick={() => setInviteOpen(true)}
                  >
                    <UserPlus /> Invite Classmates
                  </Button>
                </>
              ) : (
                <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
                  <Link to="/classes/new">
                    <Camera /> Start your own class book
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </PageShell>
        <div className="absolute right-8 top-16 hidden w-40 rotate-6 bg-card p-2 pb-7 shadow-[var(--shadow-photo)] lg:block">
          <img
            src={chapters[0]?.photos[1] ?? book.cover}
            alt="A snapshot from the class book"
            className="aspect-square w-full object-cover"
          />
          <p className="mt-2 text-center font-hand text-base text-ink">Class of {book.classOf} ♡</p>
        </div>
      </section>

      {/* In-page nav */}
      <div className="sticky top-14 z-30 border-b border-border bg-background/95 backdrop-blur">
        <PageShell className="flex gap-4 overflow-x-auto py-3 text-[13px] sm:gap-6 sm:text-sm">
          <a href="#recent" className="shrink-0 text-muted-foreground hover:text-foreground">Recently added</a>
          <a href="#years" className="shrink-0 text-muted-foreground hover:text-foreground">Our years</a>
          <Link
            to="/classes/$classId/classmates"
            params={{ classId: book.id }}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            Classmates
          </Link>
          <Link to="/letters" className="shrink-0 text-muted-foreground hover:text-foreground">
            Future letters
          </Link>
        </PageShell>
      </div>

      {isSample ? (
        <PageShell className="pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-accent/50 bg-accent/10 px-5 py-4">
            <p className="text-sm">
              This is the sample yearbook — fictional classmates, real layout. It stays read-only
              so everybody sees the same pages.
            </p>
            <div className="flex flex-wrap gap-2">
              {state.signedIn ? (
                <Button asChild size="sm">
                  <Link to="/classes/new">Create your own class</Link>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link to="/auth">Create an account</Link>
                </Button>
              )}
            </div>
          </div>
        </PageShell>
      ) : !isMember ? (
        <PageShell className="pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-accent/50 bg-accent/10 px-5 py-4">
            <p className="text-sm">
              You can read this book, but adding memories needs an invite. Ask the class owner for
              the link.
            </p>
            {state.signedIn ? null : (
              <Button asChild size="sm" variant="outline">
                <Link to="/auth" search={{ redirect: `/classes/${book.id}` }}>
                  Sign in
                </Link>
              </Button>
            )}
          </div>
        </PageShell>
      ) : null}

      {memories.length === 0 ? (
        <PageShell className="pt-12">
          <EmptyState
            icon={<Sparkles className="h-7 w-7" strokeWidth={1.5} />}
            title="This book is still blank"
            body="Every yearbook starts with one photo and one paragraph. Add the first memory — a graduation, a trip, an ordinary Tuesday nobody forgot."
            action={
              canWrite ? (
                <Button asChild>
                  <Link to="/classes/$classId/memories/new" params={{ classId: book.id }}>
                    <Camera /> Start your first memory
                  </Link>
                </Button>
              ) : undefined
            }
          />
        </PageShell>
      ) : (
        <>
          {/* Revisit */}
          <PageShell id="recent" className="scroll-mt-32 py-14 md:py-16">
            <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <SectionHead
                  title="Recently added"
                  hint="Newest uploads first — each one stays in the year it happened."
                />
                <div className="mt-6 grid gap-6 sm:grid-cols-3">
                  {recent.map((m, i) => (
                    <MemoryCard key={m.id} memory={m} showAdded={!isSample} revealIndex={i} />
                  ))}
                </div>
              </div>
              {revisit ? (
                <div>
                  <SectionHead
                    title="Worth revisiting"
                    hint={
                      anniversaries.length
                        ? `${monthLong(state.demoNow)} memories, years apart.`
                        : "The page that started this book."
                    }
                  />
                  <Link
                    to="/classes/$classId/memories/$memoryId"
                    params={{ classId: book.id, memoryId: revisit.id }}
                    className="group mt-6 block overflow-hidden bg-primary text-primary-foreground"
                  >
                    <img
                      src={revisit.cover}
                      alt={revisit.title}
                      className="h-52 w-full object-cover opacity-85 transition-opacity group-hover:opacity-100 lg:h-64"
                    />
                    <div className="p-6">
                      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] opacity-70">
                        <CalendarHeart className="h-3.5 w-3.5" />{" "}
                        {anniversaries.length ? "Anniversary" : "From the archive"}
                      </p>
                      <p className="mt-2 font-serif text-2xl">{revisit.title}</p>
                      <p className="mt-1 text-sm opacity-80">
                        {formatDate(revisit.eventDate)}
                        {revisit.location ? ` · ${revisit.location}` : ""}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium">
                        Relive this memory <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </div>
              ) : null}
            </div>
          </PageShell>

          {/* Years */}
          <PageShell id="years" className="scroll-mt-32 pb-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl md:text-5xl">Our Years Together</h2>
                <p className="mt-2 max-w-xl text-muted-foreground">
                  A collection of moments, big and small, that made our journey special.
                </p>
              </div>
              <p className="font-hand text-2xl text-accent">Scroll through our story ↓</p>
            </div>

            <ol className="mt-12 space-y-16 border-l border-border pl-6 md:pl-10">
              {chapters.map((ch, i) => {
                const yearMemories = memoriesOfYear(state, book.id, ch.year);
                return (
                  <li
                    key={ch.year}
                    data-reveal
                    className="relative grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]"
                  >
                    <span className="absolute -left-[31px] top-4 h-3 w-3 rounded-full bg-primary md:-left-[47px]" />
                    <div>
                      <p className="font-serif text-5xl">{ch.year}</p>
                      <p className="mt-2 font-serif text-xl">{ch.title}</p>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{ch.blurb}</p>
                      <Button asChild className="mt-5" size="sm">
                        <Link to="/classes/$classId/years/$year" params={{ classId: book.id, year: String(ch.year) }}>
                          Explore this year · {plural(yearMemories.length, "memory", "memories")}
                          <ArrowRight />
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {ch.photos.slice(0, 3).map((src, j) => (
                        <Photo
                          key={j}
                          src={src}
                          alt={`${ch.year} memory`}
                          rotate={j % 2 ? "1.2deg" : "-1.2deg"}
                          className={j === 0 ? "col-span-2 sm:col-span-1" : ""}
                          imgClassName={j === 0 ? "aspect-[16/10] sm:aspect-[4/5]" : "aspect-[4/5]"}
                          revealDelayMs={j * 90}
                        />
                      ))}
                      <div className="col-span-2 flex items-end sm:col-span-3">
                        <HandNote rotate={i % 2 ? "1.4deg" : "-1.6deg"} className="ml-auto">
                          {ch.note} ♡
                        </HandNote>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </PageShell>
        </>
      )}

      {/* Classmates + letters */}
      <PageShell className="mt-16 grid gap-6 md:grid-cols-2">
        <div className="border border-border bg-card p-7" data-reveal>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-serif text-2xl">Classmates</h3>
            <Users className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-4">
            <AvatarStack ids={members.map((m) => m.id)} />
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Only classmates who joined and chose to be listed appear here — {plural(members.length, "person", "people")} so far.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/classes/$classId/classmates" params={{ classId: book.id }}>
              Open the class directory <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="bg-paper p-7" data-reveal style={revealDelay(1)}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-serif text-2xl">Future Letters</h3>
            <Mail className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Write to a classmate today. The letter stays sealed until the date you choose.
          </p>
          {canWrite ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild variant="outline" className="border-ink/25 bg-transparent">
                <Link to="/letters/new" search={{ classId: book.id }}>
                  Write a letter
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/letters">Open the letter box</Link>
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">
              Letters open once you join a class of your own.
            </p>
          )}
        </div>
      </PageShell>

      <PageShell>
        <DemoNote className="mt-10">
          {isSample
            ? "The people, photos and stories in this sample class are fictional. Nothing you do here changes the book."
            : "This book is only readable by the classmates who joined it. Anything you add is saved to D1 and appears for everyone in the class."}
        </DemoNote>
      </PageShell>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Invite your classmates</DialogTitle>
            <DialogDescription>
              Anyone with this link can join {book.school} · Class of {book.classOf}. Only people
              who have the link ever see the book.
            </DialogDescription>
          </DialogHeader>

          {inviteDead ? (
            <div className="border border-destructive/40 bg-destructive/5 p-3 text-sm">
              This link is no longer active
              {book.inviteRevokedAt ? " — you cancelled it." : " — it expired."}
              {isOwner ? " Issue a new one below." : " Ask the class owner for a new one."}
            </div>
          ) : (
            <div className="border border-border bg-background p-3">
              <p className="break-all text-sm">{inviteUrl}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {inviteDead ? null : (
              <Button onClick={copyInvite} variant="outline">
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
              </Button>
            )}
            {inviteDead ? null : (
              <Button asChild variant="ghost">
                <Link to="/join/$token" params={{ token: book.inviteToken }} onClick={() => setInviteOpen(false)}>
                  Preview the join page
                </Link>
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {book.inviteExpiresAt
              ? `Expires ${formatDate(book.inviteExpiresAt)}. `
              : "No expiry set. "}
            Only the class owner can change this link.
          </p>

          {isOwner ? (
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button
                variant="outline"
                onClick={async () => {
                  const next = await actions.rotateInvite(book.id);
                  if (next) {
                    setCopied(false);
                    toast("New invite link issued. The old one stopped working.");
                  }
                }}
              >
                <RefreshCw /> Issue a new link
              </Button>
              {book.inviteRevokedAt ? null : (
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await actions.revokeInvite(book.id);
                    toast("Invite link cancelled.");
                  }}
                >
                  Cancel this link
                </Button>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
