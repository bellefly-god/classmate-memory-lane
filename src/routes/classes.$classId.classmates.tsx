import { createFileRoute, Link } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useState } from "react";
import { ArrowRight, Check, Copy, MapPin, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DemoNote, EmptyState, Kicker, PageShell } from "@/components/yearbook/ui";
import { classById, membersOfClass, memoriesForMember, useStore } from "@/lib/store";
import { photos } from "@/lib/yearbook-data";
import { plural } from "@/lib/format";
import { indexableSample } from "@/lib/sample-books";

export const Route = createFileRoute("/classes/$classId/classmates")({
  head: ({ params, matches }) => {
    const sample = indexableSample(params.classId, matches);
    return {
      meta: [
        { name: "robots", content: "noindex" },
        {
          title: sample
            ? `Classmates · ${sample.shortSchool} | OurYearbook`
            : "Classmates | OurYearbook",
        },
        {
          name: "description",
          content: sample
            ? `The fictional ${sample.school} class directory. Classmates are made up and these pages are read-only.`
            : "The class directory: only classmates who joined and chose to be listed appear here.",
        },
      ],
    };
  },
  component: gate("The classmate list", Classmates, "class"),
});

const toneBg = [
  "from-[#d9c8a9] to-[#b99b72]",
  "from-[#b9c3b0] to-[#7d8f78]",
  "from-[#d3b8ae] to-[#a97f72]",
  "from-[#bcc4cc] to-[#7f8b96]",
  "from-[#d6c7a1] to-[#9c8552]",
];

const backdrops = [
  photos.classHero,
  photos.picnic,
  photos.graduation,
  photos.study,
  photos.bigsur,
  photos.campfire,
  photos.roadtrip,
  photos.school,
];

function Classmates() {
  const { classId } = Route.useParams();
  const { state, me } = useStore();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const book = classById(state, classId);
  if (!book) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            title="Class not found"
            body="This directory belongs to a class you haven't joined."
            action={
              <Button asChild>
                <Link to="/classes">Back to my classes</Link>
              </Button>
            }
          />
        </PageShell>
      </main>
    );
  }

  const all = membersOfClass(state, book.id);
  const listed = all.filter((m) => m.showInDirectory);
  const hidden = all.length - listed.length;
  const inviteUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/join/${book.inviteToken}`;

  return (
    <main className="pb-20">
      <PageShell className="pt-8 md:pt-10">
        <Link
          to="/classes/$classId"
          params={{ classId: book.id }}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {book.title}
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-8">
          <div>
            <Kicker>Class directory</Kicker>
            <h1 className="mt-2 font-serif text-4xl md:text-5xl">Classmates</h1>
            <p className="mt-2 max-w-xl text-muted-foreground">
              {plural(listed.length, "person", "people")} from {book.school} · Class of {book.classOf}.
              Only classmates who joined and chose to be listed appear here.
            </p>
          </div>
          {book.isSample ? (
            <span className="text-sm text-muted-foreground">Fictional classmates · read-only sample</span>
          ) : (
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus /> Invite someone
            </Button>
          )}
        </div>

        {listed.length === 0 ? (
          <EmptyState
            className="mt-10"
            icon={<Users className="h-7 w-7" strokeWidth={1.5} />}
            title="Nobody has joined yet"
            body="Share the invite link. People appear here only after they join and agree to be listed."
            action={<Button onClick={() => setInviteOpen(true)}>Copy the invite link</Button>}
          />
        ) : (
          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {listed.map((m, i) => {
              const contributions = memoriesForMember(state, m.id).filter((x) => x.classId === book.id);
              return (
                <li key={m.id}>
                  <Link to="/members/$memberId" params={{ memberId: m.id }} className="group block">
                    <div className="photo-grain relative aspect-[4/5] overflow-hidden">
                      <img
                        src={backdrops[i % backdrops.length]}
                        alt=""
                        aria-hidden
                        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-50 grayscale transition-transform duration-700 group-hover:scale-110"
                      />
                      <div
                        className={`absolute inset-0 bg-gradient-to-b ${toneBg[(m.tone - 1) % toneBg.length]} opacity-80 mix-blend-multiply`}
                      />
                      <span className="absolute inset-2 z-[2] border border-white/25" />
                      <span className="absolute bottom-4 left-4 z-[3] rounded-full bg-black/35 px-2.5 py-1 font-serif text-[11px] tracking-[0.18em] text-white/95 backdrop-blur-sm">
                        {m.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </span>
                      <span className="absolute right-4 top-4 z-[2] text-[9px] uppercase tracking-[0.24em] text-white/60">
                        Class of {book.classOf}
                      </span>
                      {m.id === me.id ? (
                        <span className="absolute left-4 top-4 z-[3] rounded-full bg-card/90 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-ink">
                          You
                        </span>
                      ) : null}
                      <span className="absolute inset-x-0 bottom-0 z-[3] translate-y-2 bg-gradient-to-t from-black/65 to-transparent px-3 pb-2 pt-10 text-[11px] text-white/90 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                        {plural(contributions.length, "memory", "memories")} · view profile
                      </span>
                    </div>
                    <p className="mt-3 font-serif text-lg leading-tight group-hover:underline group-hover:underline-offset-4">
                      {m.name}
                    </p>
                    {m.city ? (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" /> {m.city}
                      </p>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {hidden > 0 ? (
          <p className="mt-8 text-xs text-muted-foreground">
            {plural(hidden, "classmate")} joined but chose not to be listed in the directory.
          </p>
        ) : null}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
          <p className="text-sm text-muted-foreground">
            Looking for a specific memory instead?
          </p>
          <Button asChild variant="ghost">
            <Link to="/classes/$classId" params={{ classId: book.id }}>
              Back to the yearbook <ArrowRight />
            </Link>
          </Button>
        </div>

        <DemoNote className="mt-6">
          Portraits are optional — a classmate can stay listed with initials only, and people who
          never join never get a public profile. In the sample yearbook, classmates and photos are
          fictional and the pages are read-only.
        </DemoNote>
      </PageShell>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Invite a classmate</DialogTitle>
            <DialogDescription>
              Send this link to {book.school} · Class of {book.classOf}. It only opens this class.
            </DialogDescription>
          </DialogHeader>
          <div className="border border-border bg-background p-3">
            <p className="break-all text-sm">{inviteUrl}</p>
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(inviteUrl);
                setCopied(true);
                toast("Invite link copied.");
              } catch {
                toast("Copy failed — select the link manually.");
              }
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy invite link"}
          </Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}
