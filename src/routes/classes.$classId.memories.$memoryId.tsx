import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, MapPin, PenLine, Share2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AvatarStack, MemberAvatar } from "@/components/yearbook/avatar";
import { classById, memberById, memoryById, relatedMemories, type Comment, type Story } from "@/lib/yearbook-data";

export const Route = createFileRoute("/classes/$classId/memories/$memoryId")({
  loader: ({ params }) => {
    const book = classById(params.classId);
    const memory = memoryById(params.memoryId);
    if (!book || !memory) throw notFound();
    return { book, memory };
  },
  head: ({ loaderData }) => {
    const t = loaderData ? loaderData.memory.title : "Memory";
    const d = loaderData
      ? `${loaderData.memory.eventDateLabel}${loaderData.memory.location ? ` · ${loaderData.memory.location}` : ""} — stories from ${loaderData.book.school} Class of ${loaderData.book.classOf}.`
      : "A shared class memory.";
    return {
      meta: [
        { title: `${t} | OurYearbook` },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => <p className="p-12 text-center text-muted-foreground">This memory doesn't exist or you don't have access.</p>,
  component: MemoryDetail,
});

const ME = "alex";
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function MemoryDetail() {
  const { book, memory } = Route.useLoaderData();
  const [stories, setStories] = useState<Story[]>(memory.stories);
  const [comments, setComments] = useState<Comment[]>(memory.comments);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState("");
  const [comment, setComment] = useState("");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const photos = stories.flatMap((s) => s.photos);
  const related = relatedMemories(memory);

  const openWriter = () => {
    setWriting(true);
    setTimeout(() => document.getElementById("story-form")?.scrollIntoView({ block: "center" }), 0);
  };
  const submitStory = () => {
    if (!draft.trim()) return;
    setStories((s) => [...s, { id: crypto.randomUUID(), authorId: ME, sharedAt: today(), text: draft.trim(), photos: [] }]);
    setDraft("");
    setWriting(false);
    toast("Your side of the story was added (demo — not saved).");
  };

  const tabs = [
    ["story", "Story", stories.length],
    ["photos", "Photos", photos.length],
    ["classmates", "Classmates", memory.participantCount],
    ["comments", "Comments", comments.length],
  ] as const;

  return (
    <main className="pb-24">
      <section className="relative isolate min-h-[520px] overflow-hidden md:min-h-[600px]">
        <img src={memory.cover} alt={memory.title} width={1600} height={912} className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-overlay/85 via-overlay/25 to-overlay/30" />
        <div className="mx-auto flex min-h-[520px] max-w-[1440px] flex-col px-4 py-6 text-overlay-foreground md:min-h-[600px] md:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link to="/classes/$classId" params={{ classId: book.id }} className="inline-flex min-w-0 items-center gap-2 text-sm opacity-90 hover:opacity-100">
              <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="truncate">Back to Class of {book.classOf} · {memory.year}</span>
            </Link>
            <Button size="sm" variant="secondary" onClick={() => toast("Share links are only visible to signed-in classmates (demo).")}>
              <Share2 /> Share
            </Button>
          </div>
          <div className="mt-auto animate-fade-up">
            <h1 className="font-serif text-4xl leading-tight md:text-6xl">{memory.title}</h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-base">
              <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" /> {memory.eventDateLabel}</span>
              {memory.location && <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" /> {memory.location}</span>}
            </div>
            <div className="mt-5 flex items-center gap-3">
              <AvatarStack ids={memory.participantIds} extra={memory.participantCount - memory.participantIds.length} />
              <span className="text-sm">{memory.participantCount} classmates were here</span>
            </div>
          </div>
          {memory.quote && <p className="absolute bottom-10 right-10 hidden max-w-60 text-right font-hand text-3xl leading-tight lg:block">{memory.quote} ♡</p>}
        </div>
      </section>

      <div className="sticky top-14 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 md:px-8">
          <nav className="flex min-w-0 flex-1 gap-5 overflow-x-auto py-3 text-sm">
            {tabs.map(([id, label, n]) => (
              <a key={id} href={`#${id}`} className="shrink-0 text-muted-foreground hover:text-foreground">
                {label} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-xs">{n}</span>
              </a>
            ))}
          </nav>
          <Button size="sm" className="hidden shrink-0 sm:inline-flex" onClick={openWriter}>Add Your Side of the Story <PenLine /></Button>
        </div>
      </div>
      <Button className="fixed bottom-4 left-4 right-4 z-30 shadow-lg sm:hidden" size="lg" onClick={openWriter}>Add Your Side of the Story <PenLine /></Button>

      <div className="mx-auto grid max-w-[1440px] gap-12 px-4 py-12 md:px-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-16">
          <section id="story" className="scroll-mt-32 space-y-14">
            {stories.map((s) => {
              const a = memberById(s.authorId);
              return (
                <article key={s.id} className="grid gap-4 md:grid-cols-[110px_minmax(0,1fr)]">
                  <p className="text-xs text-muted-foreground md:pt-3">{s.sharedAt}</p>
                  <div>
                    <div className="flex items-center gap-3">
                      <MemberAvatar id={s.authorId} className="h-11 w-11" />
                      <div className="min-w-0">
                        <p className="font-medium">{a?.name}</p>
                        <p className="text-xs text-muted-foreground">Shared on {s.sharedAt}</p>
                      </div>
                    </div>
                    <p className="mt-4 max-w-2xl font-serif text-lg leading-relaxed">{s.text}</p>
                    {s.photos.length > 0 && (
                      <div className={`mt-5 grid gap-3 ${s.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                        {s.photos.map((p, i) => (
                          <button key={i} onClick={() => setLightbox(p.src)} className="overflow-hidden">
                            <img src={p.src} alt={p.alt} loading="lazy" className={`${s.photos.length > 1 ? "aspect-[4/3]" : "aspect-[21/9]"} w-full object-cover transition-transform duration-500 hover:scale-105`} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
            {writing && (
              <div id="story-form" className="border border-border bg-card p-6 md:ml-[126px]">
                <p className="font-serif text-xl">Your side of the story</p>
                <p className="text-xs text-muted-foreground">Signed as {memberById(ME)?.name}. It's shown separately — nobody else can edit it.</p>
                <Textarea className="mt-4 min-h-32" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What do you remember about this day?" />
                <div className="mt-4 flex gap-3">
                  <Button onClick={submitStory} disabled={!draft.trim()}>Add to the story</Button>
                  <Button variant="ghost" onClick={() => setWriting(false)}>Cancel</Button>
                </div>
              </div>
            )}
          </section>

          <section id="photos" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Photos</h2>
            <div className="mt-5 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
              {photos.map((p, i) => (
                <button key={i} onClick={() => setLightbox(p.src)} className="w-64 shrink-0 snap-start sm:w-auto">
                  <img src={p.src} alt={p.alt} loading="lazy" className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          </section>

          <section id="classmates" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Classmates</h2>
            <div className="mt-5 flex flex-wrap gap-5">
              {memory.participantIds.map((id) => (
                <div key={id} className="flex items-center gap-2">
                  <MemberAvatar id={id} className="h-10 w-10" />
                  <span className="text-sm">{memberById(id)?.name}</span>
                </div>
              ))}
              <span className="self-center text-sm text-muted-foreground">+{memory.participantCount - memory.participantIds.length} more</span>
            </div>
          </section>

          <section id="comments" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Comments</h2>
            <p className="text-sm text-muted-foreground">Quick notes and replies — separate from the story.</p>
            <ul className="mt-5 space-y-4">
              {comments.length === 0 && <li className="text-sm text-muted-foreground">No comments yet. Say hi!</li>}
              {comments.map((c) => (
                <li key={c.id} className="flex gap-3 border-b border-border pb-4">
                  <MemberAvatar id={c.authorId} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm"><span className="font-medium">{memberById(c.authorId)?.name}</span> <span className="text-xs text-muted-foreground">· {c.at}</span></p>
                    <p className="mt-1 text-sm">{c.text}</p>
                    <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
                      <button onClick={() => toast("Replies are coming soon (demo).")}>Reply</button>
                      {c.authorId === ME ? (
                        <button onClick={() => setComments((cs) => cs.filter((x) => x.id !== c.id))}>Delete</button>
                      ) : (
                        <button onClick={() => toast("Thanks — this comment was reported (demo).")}>Report</button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <form
              className="mt-5 flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!comment.trim()) return;
                setComments((cs) => [...cs, { id: crypto.randomUUID(), authorId: ME, at: today(), text: comment.trim() }]);
                setComment("");
              }}
            >
              <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" className="min-w-0 flex-1 rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
              <Button type="submit" variant="outline" disabled={!comment.trim()}>Post</Button>
            </form>
          </section>
        </div>

        <aside className="space-y-6">
          {memory.location && (
            <div className="border border-border bg-card p-5">
              <p className="inline-flex items-center gap-2 font-medium"><MapPin className="h-4 w-4 text-accent" /> {memory.location}</p>
              <a className="mt-2 block text-sm text-primary underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/${encodeURIComponent(memory.location)}`}>View on map →</a>
            </div>
          )}
          <div className="border border-border bg-card p-5">
            <p className="font-medium">Related memories</p>
            <ul className="mt-4 space-y-4">
              {related.map((m) => (
                <li key={m.id}>
                  <Link to="/classes/$classId/memories/$memoryId" params={{ classId: book.id, memoryId: m.id }} className="flex items-center gap-3 hover:opacity-80">
                    <img src={m.cover} alt="" loading="lazy" className="h-12 w-16 shrink-0 object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{m.title}</p>
                      <p className="text-xs text-muted-foreground">{m.eventDateLabel}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="rotate-[-2deg] bg-paper p-6 font-hand text-2xl leading-snug text-ink shadow-[var(--shadow-photo)]">Same people, different paths, still connected ♡</p>
        </aside>
      </div>

      {lightbox && (
        <div role="dialog" aria-modal className="fixed inset-0 z-50 grid place-items-center bg-overlay/90 p-4" onClick={() => setLightbox(null)}>
          <button aria-label="Close" className="absolute right-4 top-4 text-overlay-foreground"><X className="h-7 w-7" /></button>
          <img src={lightbox} alt="" className="max-h-[85vh] max-w-full object-contain" />
        </div>
      )}
    </main>
  );
}
