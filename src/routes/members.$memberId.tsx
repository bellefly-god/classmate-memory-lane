import { createFileRoute, Link } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useState } from "react";
import { ArrowRight, CalendarDays, EyeOff, MapPin, Pencil, Quote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DemoNote, EmptyState, Kicker, MemoryCard, PageShell, SectionHead } from "@/components/yearbook/ui";
import { classesOfMember, memoriesForMember, memberById, useStore } from "@/lib/store";
import { photos } from "@/lib/yearbook-data";
import { formatDate, plural } from "@/lib/format";

export const Route = createFileRoute("/members/$memberId")({
  head: () => ({
    meta: [
    { name: "robots", content: "noindex" },
      { title: "A classmate | OurYearbook" },
      {
        name: "description",
        content: "A classmate's profile: the classes they belong to and the memories they helped write.",
      },
    ],
  }),
  component: gate("Classmate profiles", MemberProfile, "member"),
});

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

function MemberProfile() {
  const { memberId } = Route.useParams();
  const { state, me, actions } = useStore();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [listed, setListed] = useState(true);

  const member = memberById(state, memberId);
  const isMe = memberId === me.id;

  if (!member) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            title="This profile isn't available"
            body="People only get a profile after they join a class. There are no auto-created pages for classmates who never signed up."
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

  const myClasses = classesOfMember(state, member.id);
  const shared = myClasses.filter((c) =>
    state.memberships.some((ms) => ms.classId === c.id && ms.memberId === me.id),
  );
  const contributions = memoriesForMember(state, member.id);
  const visibleMemories = contributions.filter((m) => shared.some((c) => c.id === m.classId));
  const paragraphs = visibleMemories.flatMap((m) =>
    m.stories
      .filter((s) => s.authorId === member.id)
      .map((s) => ({ memory: m, story: s })),
  );
  const sampleClassIds = new Set(state.classes.filter((c) => c.isSample).map((c) => c.id));

  const openEdit = () => {
    setName(member.name);
    setBio(member.bio);
    setCity(member.city);
    setListed(member.showInDirectory);
    setEditing(true);
  };

  return (
    <main className="pb-20">
      <PageShell className="pt-8 md:pt-10">
        <div className="grid gap-10 border-b border-border pb-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div className="photo-grain relative aspect-[4/5] overflow-hidden lg:aspect-auto lg:h-[260px]">
            <img
              src={backdrops[(member.tone - 1) % backdrops.length]}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full object-cover opacity-50 grayscale"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#d9c8a9] to-[#b99b72] opacity-80 mix-blend-multiply" />
            <span className="absolute inset-2 z-[2] border border-white/25" />
            <span className="absolute bottom-4 left-4 z-[3] rounded-full bg-black/35 px-2.5 py-1 font-serif text-xs tracking-[0.18em] text-white/95 backdrop-blur-sm">
              {member.name
                .split(" ")
                .map((n) => n[0])
                .join("")}
            </span>
          </div>
          <div className="min-w-0">
            <Kicker>Classmate profile</Kicker>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="font-serif text-4xl leading-tight md:text-5xl">{member.name}</h1>
              {isMe ? (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  You
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-muted-foreground">{member.headline}</p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {member.city ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {member.city}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> Joined {formatDate(member.joinedAt)}
              </span>
            </div>
            {member.bio ? (
              <p className="mt-4 max-w-xl text-sm leading-relaxed">{member.bio}</p>
            ) : (
              <p className="mt-4 max-w-xl text-sm text-muted-foreground">
                {isMe
                  ? "You haven't written a short intro yet."
                  : "This classmate hasn't written an intro yet."}
              </p>
            )}
            {member.quote ? (
              <p className="mt-5 inline-flex items-start gap-2 font-hand text-xl text-ink/80">
                <Quote className="mt-1 h-4 w-4 text-accent" /> {member.quote}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              {isMe ? (
                <Button variant="outline" onClick={openEdit}>
                  <Pencil /> Edit my profile
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link to="/letters/new" search={{ to: member.id }}>
                    Write them a future letter
                  </Link>
                </Button>
              )}
              {shared[0] ? (
                <Button asChild variant="ghost">
                  <Link to="/classes/$classId/classmates" params={{ classId: shared[0].id }}>
                    See the class directory <ArrowRight />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <section className="mt-10">
          <SectionHead
            title="Classes"
            hint="A profile never mixes content between classes — each book stays separate."
          />
          {myClasses.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Not a member of any class yet.</p>
          ) : (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {myClasses.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/classes/$classId"
                    params={{ classId: c.id }}
                    className="flex items-center gap-4 border border-border bg-card p-4 hover:border-foreground/25"
                  >
                    <img src={c.cover} alt={`${c.title} cover`} className="h-14 w-20 shrink-0 object-cover" />
                    <span className="min-w-0">
                      <span className="block truncate font-serif text-lg">{c.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {c.school} · Class of {c.classOf}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-14">
          <SectionHead
            title="Memories they helped write"
            hint={`${plural(visibleMemories.length, "memory", "memories")} · ${plural(paragraphs.length, "signed paragraph", "signed paragraphs")}`}
          />
          {visibleMemories.length === 0 ? (
            <EmptyState
              className="mt-5"
              title="No memories yet"
              body={
                isMe
                  ? "Add your first memory to the class book and it will appear here."
                  : "This classmate hasn't added to the book yet."
              }
              action={
                isMe && shared[0] ? (
                  <Button asChild>
                    <Link to="/classes/$classId/memories/new" params={{ classId: shared[0].id }}>
                      Add a memory
                    </Link>
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleMemories.slice(0, 6).map((m, i) => (
                <MemoryCard key={m.id} memory={m} revealIndex={i} />
              ))}
            </div>
          )}
        </section>

        {paragraphs.length > 0 ? (
          <section className="mt-14">
            <SectionHead title="In their own words" hint="Every paragraph stays signed to its author." />
            <ul className="mt-6 space-y-8">
              {paragraphs.slice(0, 4).map(({ memory, story }) => (
                <li key={story.id} className="grid gap-3 border-b border-border pb-6 sm:grid-cols-[104px_minmax(0,1fr)]">
                  <p className="text-xs text-muted-foreground sm:pt-1">
                    {sampleClassIds.has(memory.classId) ? "" : formatDate(story.sharedAt)}
                  </p>
                  <div>
                    <p className="font-serif text-lg leading-relaxed">“{story.text}”</p>
                    <Link
                      to="/classes/$classId/memories/$memoryId"
                      params={{ classId: memory.classId, memoryId: memory.id }}
                      className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline underline-offset-4"
                    >
                      In {memory.title} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {isMe && !member.showInDirectory ? (
          <p className="mt-8 inline-flex items-center gap-2 text-xs text-muted-foreground">
            <EyeOff className="h-3.5 w-3.5" /> You are currently hidden from the class directory.
          </p>
        ) : null}

        <DemoNote className="mt-10">
          In the sample yearbook the classmates and portraits are fictional. In your own classes,
          portraits are optional and privacy settings are enforced server-side.
        </DemoNote>
      </PageShell>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Edit my profile</DialogTitle>
            <DialogDescription>
              This is what classmates in your classes see. You can stay listed without a photo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="p-name">Name</Label>
              <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="p-city">City (optional)</Label>
              <Input id="p-city" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="p-bio">Short intro</Label>
              <Textarea
                id="p-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1.5 min-h-24"
                placeholder="Two sentences your classmates would recognise."
              />
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={listed}
                onChange={(e) => setListed(e.target.checked)}
                className="mt-1 accent-[var(--color-primary)]"
              />
              <span>
                Show me in the class directory
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Turning this off hides your portrait and intro. Your signed stories stay in the book.
                </span>
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                actions.updateProfile({
                  name: name.trim() || member.name,
                  bio: bio.trim(),
                  city: city.trim(),
                  showInDirectory: listed,
                });
                setEditing(false);
                toast("Profile updated.");
              }}
            >
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
