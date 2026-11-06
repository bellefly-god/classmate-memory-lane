import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Flag,
  Lock,
  MapPin,
  Pencil,
  PenLine,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import { AvatarStack, MemberAvatar } from "@/components/yearbook/avatar";
import { Lightbox } from "@/components/yearbook/lightbox";
import { PhotoUploader } from "@/components/yearbook/photo-uploader";
import { DemoNote, EmptyState, HandNote, PageShell } from "@/components/yearbook/ui";
import {
  classById,
  memberById,
  membersOfClass,
  photoCount,
  relatedMemories,
  useStore,
} from "@/lib/store";
import { allTags } from "@/lib/yearbook-data";
import { formatDate, formatEventRange, plural } from "@/lib/format";
import { indexableSampleContent, sampleBookUrl, SITE_URL } from "@/lib/sample-books";

export const Route = createFileRoute("/classes/$classId/memories/$memoryId")({
  head: ({ params, matches }) => {
    const sample = indexableSampleContent(params.classId, matches);
    const memory = sample?.memories.find((item) => item.id === params.memoryId);
    if (!sample || !memory) {
      return {
        meta: [
          { name: "robots", content: "noindex, nofollow" },
          { title: "A memory | OurYearbook" },
          { name: "description", content: "A memory from a private class yearbook." },
        ],
      };
    }
    const title = `${memory.title} · ${sample.book.shortSchool} | OurYearbook`;
    const description = `${memory.title}, a ${memory.year} memory from the fictional ${sample.book.school} sample yearbook. Photos and classmates' stories.`;
    const url = `${sampleBookUrl(sample.book)}/memories/${encodeURIComponent(memory.id)}`;
    return {
      meta: [
        { name: "robots", content: "index, follow" },
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: `${SITE_URL}${sample.book.cover}` },
        { property: "og:image:width", content: String(sample.book.coverWidth) },
        { property: "og:image:height", content: String(sample.book.coverHeight) },
        { property: "og:image:alt", content: `${sample.book.title} — ${sample.book.school}` },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: `${SITE_URL}${sample.book.cover}` },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: MemoryDetail,
});

function MemoryDetail() {
  const { classId, memoryId } = Route.useParams();
  const { state, me, actions } = useStore();
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftPhotos, setDraftPhotos] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingStory, setEditingStory] = useState<{
    id: string;
    text: string;
    photos: string[];
  } | null>(null);
  const [form, setForm] = useState({
    title: "",
    eventDate: "",
    eventDateEnd: "",
    location: "",
    tags: [] as string[],
    participantIds: [] as string[],
  });
  const formRef = useRef<HTMLDivElement>(null);
  const commentRef = useRef<HTMLInputElement>(null);

  const book = classById(state, classId);
  const memory = state.memories.find((m) => m.id === memoryId && m.classId === classId);
  const canWrite =
    state.signedIn &&
    !book?.isSample &&
    state.memberships.some((m) => m.classId === classId && m.memberId === me.id);

  useEffect(() => {
    setWriting(false);
    setDraft("");
    setDraftPhotos([]);
    setComment("");
    setReplyTo(null);
  }, [memoryId]);

  const photos = useMemo(() => {
    if (!memory) return [];
    const seen = new Set<string>();
    return memory.stories
      .flatMap((s) => s.photos.map((p) => ({ ...p, authorId: s.authorId })))
      .filter((p) => {
        const key = p.src.slice(-40) + p.alt;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [memory]);

  if (!book || !memory) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            icon={<Lock className="h-7 w-7" strokeWidth={1.5} />}
            title="This memory isn't available"
            body="It may have been removed, or it belongs to a class you haven't joined. Memories are never public."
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

  const related = relatedMemories(state, memory);
  const isMember = state.memberships.some((m) => m.classId === classId && m.memberId === me.id);
  const isOwner = state.memberships.some(
    (m) => m.classId === classId && m.memberId === me.id && m.role === "owner",
  );
  const canEdit = canWrite && (memory.createdBy === me.id || isOwner);

  const openEdit = () => {
    setForm({
      title: memory.title,
      eventDate: memory.eventDate,
      eventDateEnd: memory.eventDateEnd ?? "",
      location: memory.location ?? "",
      tags: memory.tags,
      participantIds: memory.participantIds,
    });
    setEditing(true);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.eventDate) {
      toast("A memory needs a title and the date it happened.");
      return;
    }
    actions.updateMemory(memory.id, {
      title: form.title.trim(),
      eventDate: form.eventDate,
      eventDateEnd: form.eventDateEnd || undefined,
      location: form.location.trim() || undefined,
      tags: form.tags,
      participantIds: form.participantIds,
    });
    setEditing(false);
    toast("Memory details updated.");
  };

  const startEditStory = (storyId: string, text: string, photoSrcs: string[]) => {
    setEditingStory({ id: storyId, text, photos: photoSrcs });
  };

  const saveStoryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory) return;
    const trimmed = editingStory.text.trim();
    if (trimmed.length < 3) {
      toast("Keep at least a few words.");
      return;
    }
    const ok = await actions.updateStory(editingStory.id, trimmed, editingStory.photos);
    if (ok) {
      setEditingStory(null);
      toast("Your paragraph was updated.");
    }
  };

  const deleteStory = async (storyId: string) => {
    await actions.deleteStory(storyId);
    toast("Your paragraph was removed.");
  };

  const openWriter = () => {
    if (!canWrite) return;
    setWriting(true);
    requestAnimationFrame(() =>
      formRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
  };

  const submitStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft.trim();
    const photos = draftPhotos;
    setDraft("");
    setDraftPhotos([]);
    setWriting(false);
    const ok = await actions.addStory(memory.id, text, photos);
    if (ok) toast("Your side of the story was added to the class book.");
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    const text = comment.trim();
    setComment("");
    setReplyTo(null);
    await actions.addComment(memory.id, text);
  };

  const share = async () => {
    const url = `${window.location.origin}/classes/${book.id}/memories/${memory.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: memory.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("Link copied. Only signed-in classmates of this class can open it.");
    } catch {
      toast("Sharing was cancelled.");
    }
  };

  const tabs = [
    ["story", "Story", memory.stories.length],
    ["photos", "Photos", photos.length],
    ["classmates", "Classmates", memory.participantIds.length],
    ["comments", "Comments", memory.comments.length],
  ] as const;

  return (
    <main className="pb-28 sm:pb-20">
      {/* Cover */}
      <section className="relative isolate overflow-hidden">
        {memory.cover ? (
          <img
            src={memory.cover}
            alt={memory.title}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 -z-10 bg-primary" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0f140c]/90 via-[#0f140c]/35 to-[#0f140c]/45" />
        <PageShell className="flex min-h-[500px] flex-col py-6 text-[#f6f1e6] md:min-h-[580px]">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/classes/$classId/years/$year"
              params={{ classId: book.id, year: String(memory.year) }}
              className="inline-flex min-w-0 items-center gap-2 text-sm text-[#f6f1e6]/90 hover:text-[#f6f1e6]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Back to {memory.year} · {book.school} Class of {book.classOf}
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              {canEdit ? (
                <Button
                  size="sm"
                  variant="secondary"
                  className="bg-[#f6f1e6]/15 text-[#f6f1e6] hover:bg-[#f6f1e6]/25"
                  onClick={openEdit}
                >
                  <Pencil /> Edit
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                className="bg-[#f6f1e6]/15 text-[#f6f1e6] hover:bg-[#f6f1e6]/25"
                onClick={share}
              >
                <Share2 /> Share
              </Button>
            </div>
          </div>

          <div className="mt-auto max-w-3xl animate-fade-up">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#f6f1e6]/70 sm:text-[11px] sm:tracking-[0.3em]">
              {memory.tags.join(" · ")}
            </p>
            <h1 className="mt-3 font-serif text-4xl leading-[1.05] md:text-6xl">{memory.title}</h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm md:text-base">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4" />{" "}
                {formatEventRange(memory.eventDate, memory.eventDateEnd)}
              </span>
              {memory.location ? (
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> {memory.location}
                </span>
              ) : null}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <AvatarStack ids={memory.participantIds.slice(0, 6)} />
              <span className="text-sm">
                {plural(memory.participantIds.length, "classmate")} were here
              </span>
            </div>
          </div>
        </PageShell>
        {memory.quote ? (
          <p className="absolute bottom-12 right-8 hidden max-w-56 text-right font-hand text-3xl leading-tight text-[#f6f1e6]/95 lg:block">
            {memory.quote} ♡
          </p>
        ) : null}
      </section>

      {/* In-page nav */}
      <div className="sticky top-14 z-30 border-b border-border bg-background/95 backdrop-blur">
        <PageShell className="flex items-center gap-4">
          <nav className="flex min-w-0 flex-1 gap-4 overflow-x-auto py-3 text-[13px] sm:gap-5 sm:text-sm">
            {tabs.map(([id, label, n]) => (
              <a
                key={id}
                href={`#${id}`}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                {label} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px]">{n}</span>
              </a>
            ))}
          </nav>
          {canWrite ? (
            <Button size="sm" className="hidden shrink-0 sm:inline-flex" onClick={openWriter}>
              Add Your Side of the Story <PenLine />
            </Button>
          ) : (
            <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
              This is what classmates see
            </span>
          )}
        </PageShell>
      </div>

      {!isMember ? (
        <PageShell className="pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-accent/50 bg-accent/10 px-5 py-4">
            <p className="text-sm">
              You're reading as a guest. Join the class to add your own paragraph or comment.
            </p>
            <Button asChild size="sm">
              <Link to="/join/$token" params={{ token: book.inviteToken }}>
                Join this class
              </Link>
            </Button>
          </div>
        </PageShell>
      ) : null}

      <PageShell className="grid gap-12 py-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-16">
          {/* Story */}
          <section id="story" className="scroll-mt-32">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-serif text-3xl">The story, in their words</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Each paragraph is signed by the classmate who wrote it. Nobody can edit anyone
                  else's page.
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                Event: {formatDate(memory.eventDate)}
                {book?.isSample
                  ? ""
                  : ` · first added ${formatDate(memory.createdAt)}${memory.updatedAt ? ` · details updated ${formatDate(memory.updatedAt)}` : ""}`}
              </span>
            </div>

            {memory.stories.length === 0 ? (
              <EmptyState
                className="mt-6"
                icon={<PenLine className="h-6 w-6" strokeWidth={1.5} />}
                title="Nobody has written this one down yet"
                body="Be the first. A few sentences and one photo are enough to start the page."
                action={
                  canWrite ? (
                    <Button onClick={openWriter}>
                      <PenLine /> Add your side of the story
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="mt-8 space-y-14">
                {memory.stories.map((s, i) => {
                  const author = memberById(state, s.authorId);
                  const isMine = s.authorId === me.id;
                  const isEditing = editingStory?.id === s.id;
                  return (
                    <div key={s.id} data-reveal>
                      <article className="grid gap-4 md:grid-cols-[104px_minmax(0,1fr)]">
                        <p className="text-xs text-muted-foreground md:pt-4">
                          {book?.isSample ? "" : formatDate(s.sharedAt)}
                        </p>
                        <div>
                          <div className="flex items-center gap-3">
                            <Link to="/members/$memberId" params={{ memberId: s.authorId }}>
                              <MemberAvatar id={s.authorId} className="h-11 w-11" />
                            </Link>
                            <div className="min-w-0">
                              <Link
                                to="/members/$memberId"
                                params={{ memberId: s.authorId }}
                                className="font-medium hover:underline hover:underline-offset-4"
                              >
                                {author?.name ?? "A classmate"}
                              </Link>
                              {book?.isSample ? null : (
                                <p className="text-xs text-muted-foreground">
                                  Shared on {formatDate(s.sharedAt)}
                                  {isMine ? " · your paragraph" : ""}
                                  {s.sharedAt.slice(0, 4) !== memory.eventDate.slice(0, 4)
                                    ? ` · added ${Number(s.sharedAt.slice(0, 4)) - Number(memory.eventDate.slice(0, 4))} years later`
                                    : ""}
                                </p>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <form onSubmit={saveStoryEdit} className="mt-4">
                              <Textarea
                                value={editingStory.text}
                                onChange={(e) =>
                                  setEditingStory((prev) =>
                                    prev ? { ...prev, text: e.target.value } : null,
                                  )
                                }
                                className="min-h-32 font-serif text-base leading-relaxed"
                              />
                              <div className="mt-3">
                                <PhotoUploader
                                  value={editingStory.photos}
                                  onChange={(photos) =>
                                    setEditingStory((prev) => (prev ? { ...prev, photos } : null))
                                  }
                                  max={3}
                                  hint="Up to 3 photos."
                                />
                              </div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <Button type="submit" size="sm">
                                  Save
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingStory(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <p className="mt-4 max-w-2xl font-serif text-lg leading-relaxed">
                                {s.text}
                              </p>
                              {s.photos.length > 0 ? (
                                <div
                                  className={
                                    s.photos.length > 1
                                      ? "mt-5 grid gap-3 sm:grid-cols-2"
                                      : "mt-5 grid gap-3"
                                  }
                                >
                                  {s.photos.map((p, j) => {
                                    const idx = photos.findIndex(
                                      (x) => x.src === p.src && x.alt === p.alt,
                                    );
                                    return (
                                      <button
                                        key={`${p.src.slice(-16)}-${j}`}
                                        type="button"
                                        onClick={() => setLightbox(idx >= 0 ? idx : 0)}
                                        className="group overflow-hidden bg-card p-1.5 shadow-[var(--shadow-photo)]"
                                      >
                                        <img
                                          src={p.src}
                                          alt={p.alt}
                                          loading="lazy"
                                          className={
                                            s.photos.length > 1
                                              ? "aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                              : "aspect-[21/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                                          }
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </>
                          )}

                          {isMine && !isEditing ? (
                            <div className="mt-3 flex gap-3 text-xs text-muted-foreground">
                              <button
                                type="button"
                                onClick={() =>
                                  startEditStory(
                                    s.id,
                                    s.text,
                                    s.photos.map((p) => p.src),
                                  )
                                }
                                className="inline-flex items-center gap-1 hover:text-foreground"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm("Remove your paragraph from this memory?")) {
                                    void deleteStory(s.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1 hover:text-destructive"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </article>
                      {i === 0 && memory.quote ? (
                        <div className="mt-10 md:ml-[120px]">
                          <HandNote rotate="1deg" className="inline-block max-w-sm">
                            "{memory.quote}"
                          </HandNote>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {!writing && canWrite ? (
              <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                <p className="max-w-md text-sm text-muted-foreground">
                  {memory.stories.some((s) => s.authorId === me.id)
                    ? "You've written your part. You can add another paragraph any time."
                    : "Your version of this day is missing — add it while you still remember."}
                </p>
                <Button variant="outline" onClick={openWriter}>
                  <PenLine /> Add your side of the story
                </Button>
              </div>
            ) : null}

            {!canWrite ? (
              <p className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">
                {book?.isSample
                  ? "This is the sample yearbook, so the pages are read-only. Create your own class to start writing."
                  : "You're reading this book as a visitor. Join the class to add your side of the story."}
              </p>
            ) : null}

            <div ref={formRef} className="scroll-mt-32">
              {canWrite && writing ? (
                <form onSubmit={submitStory} className="mt-12 border border-border bg-card p-6">
                  <p className="font-serif text-xl">Your side of the story</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Signed as {me.name}. It appears as its own paragraph — nobody else can edit it.
                  </p>
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="What do you remember about this day?"
                    className="mt-4 min-h-32"
                    aria-label="Your side of the story"
                  />
                  <div className="mt-4">
                    <PhotoUploader
                      value={draftPhotos}
                      onChange={setDraftPhotos}
                      max={3}
                      hint="Up to 3 photos from this day. Resized in your browser, then uploaded to R2."
                    />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Button type="submit" disabled={!draft.trim()}>
                      Add to the story
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setWriting(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : canWrite ? (
                <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-border pt-6">
                  <Button onClick={openWriter}>
                    <PenLine /> Add Your Side of the Story
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    It will be filed under {memory.year}, next to everyone else's version.
                  </p>
                </div>
              ) : null}
            </div>
          </section>

          {/* Photos */}
          <section id="photos" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Photos</h2>
            {photos.length === 0 ? (
              <EmptyState
                className="mt-5"
                icon={<Camera className="h-6 w-6" strokeWidth={1.5} />}
                title="No photos on this page yet"
                body="A memory can be text only. Add a photo when you have one."
              />
            ) : (
              <>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(photos.length, "photo")} contributed by classmates. Tap any photo to open
                  the viewer.
                </p>
                <div className="mt-5 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
                  {photos.map((p, i) => (
                    <button
                      key={`${p.src.slice(-16)}-${i}`}
                      type="button"
                      onClick={() => setLightbox(i)}
                      className="group w-56 shrink-0 snap-start overflow-hidden sm:w-auto"
                    >
                      <img
                        src={p.src}
                        alt={p.alt}
                        loading="lazy"
                        className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Classmates */}
          <section id="classmates" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Classmates who were here</h2>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-4">
              {memory.participantIds.map((id) => (
                <Link
                  key={id}
                  to="/members/$memberId"
                  params={{ memberId: id }}
                  className="flex items-center gap-2 text-sm hover:underline hover:underline-offset-4"
                >
                  <MemberAvatar id={id} className="h-10 w-10" />
                  {memberById(state, id)?.name}
                </Link>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Tagged by whoever added the memory. Only classmates who joined the class are shown.
            </p>
          </section>

          {/* Comments */}
          <section id="comments" className="scroll-mt-32">
            <h2 className="font-serif text-3xl">Comments</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Short notes and replies — kept separate from the signed stories above.
            </p>
            <ul className="mt-6 space-y-5">
              {memory.comments.length === 0 ? (
                <li className="text-sm text-muted-foreground">No comments yet. Say hi.</li>
              ) : null}
              {memory.comments.map((c) => {
                const mine = c.authorId === me.id;
                return (
                  <li key={c.id} className="flex gap-3 border-b border-border pb-5">
                    <MemberAvatar id={c.authorId} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <Link
                          to="/members/$memberId"
                          params={{ memberId: c.authorId }}
                          className="font-medium hover:underline hover:underline-offset-4"
                        >
                          {memberById(state, c.authorId)?.name}
                        </Link>{" "}
                        {book?.isSample ? null : (
                          <span className="text-xs text-muted-foreground">· {formatDate(c.at)}</span>
                        )}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed">{c.text}</p>
                      <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo(c.authorId);
                              commentRef.current?.focus();
                            }}
                            className="hover:text-foreground"
                          >
                            Reply
                          </button>
                        ) : null}
                        {mine ? (
                          <button
                            type="button"
                            onClick={() => actions.deleteComment(memory.id, c.id)}
                            className="inline-flex items-center gap-1 hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        ) : canWrite ? (
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await actions.report({
                                targetType: "comment",
                                targetId: c.id,
                                reason: "harassment",
                              });
                              if (ok) toast("Reported. Three reports hide it from the book.");
                            }}
                            className="inline-flex items-center gap-1 hover:text-foreground"
                          >
                            <Flag className="h-3 w-3" /> Report
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {canWrite ? (
              <form onSubmit={submitComment} className="mt-5">
                {replyTo ? (
                  <p className="mb-2 text-xs text-muted-foreground">
                    Replying to {memberById(state, replyTo)?.name}
                    <button
                      type="button"
                      className="ml-2 underline underline-offset-4"
                      onClick={() => setReplyTo(null)}
                    >
                      cancel
                    </button>
                  </p>
                ) : null}
                <div className="flex gap-3">
                  <input
                    ref={commentRef}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      replyTo ? `Reply to ${memberById(state, replyTo)?.name}…` : "Write a comment…"
                    }
                    aria-label="Write a comment"
                    className="min-w-0 flex-1 rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                  <Button type="submit" variant="outline" disabled={!comment.trim()}>
                    Post
                  </Button>
                </div>
              </form>
            ) : (
              <p className="mt-5 text-sm text-muted-foreground">
                Comments are open to members of this class.{" "}
                {state.signedIn ? null : (
                  <Link to="/auth" className="text-primary underline underline-offset-4">
                    Sign in
                  </Link>
                )}
              </p>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <div className="border border-border bg-card p-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Where it happened
            </p>
            {memory.location ? (
              <>
                <p className="mt-2 inline-flex items-center gap-2 font-medium">
                  <MapPin className="h-4 w-4 text-accent" /> {memory.location}
                </p>
                <a
                  className="mt-2 block text-sm text-primary underline underline-offset-4"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.google.com/maps/search/${encodeURIComponent(memory.location)}`}
                >
                  View on map →
                </a>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No location was added for this memory.
              </p>
            )}
          </div>

          <div className="border border-border bg-card p-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              People in this memory
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {memory.participantIds.slice(0, 6).map((id) => (
                <Link key={id} to="/members/$memberId" params={{ memberId: id }}>
                  <MemberAvatar id={id} className="h-8 w-8" />
                </Link>
              ))}
              {memory.participantIds.length > 6 ? (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-muted text-[10px] text-muted-foreground">
                  +{memory.participantIds.length - 6}
                </span>
              ) : null}
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="h-3.5 w-3.5" />{" "}
              {plural(memory.participantIds.length, "person", "people")} ·{" "}
              {plural(photoCount(memory), "photo")}
            </p>
          </div>

          <div className="border border-border bg-card p-5">
            <p className="font-medium">Related memories</p>
            <ul className="mt-4 space-y-4">
              {related.map((m) => (
                <li key={m.id}>
                  <Link
                    to="/classes/$classId/memories/$memoryId"
                    params={{ classId: book.id, memoryId: m.id }}
                    className="flex items-center gap-3 hover:opacity-80"
                  >
                    {m.cover ? (
                      <img
                        src={m.cover}
                        alt={m.title}
                        loading="lazy"
                        className="h-12 w-16 shrink-0 object-cover"
                      />
                    ) : (
                      <span className="h-12 w-16 shrink-0 bg-muted" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{m.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(m.eventDate)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <HandNote rotate="-2deg">Same people, different paths, still connected ♡</HandNote>

          <DemoNote>
            Pages are filed by the year things happened, not the year they were written down. A
            story added years later still lands in {memory.year}, beside the ones written at the
            time.
          </DemoNote>
        </aside>
      </PageShell>

      {/* Mobile CTA / read-only label */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 p-3 backdrop-blur sm:hidden">
        {canWrite ? (
          <Button className="w-full" size="lg" onClick={openWriter}>
            <PenLine /> Add Your Side of the Story
          </Button>
        ) : (
          <p className="text-center text-xs text-muted-foreground">This is what classmates see</p>
        )}
      </div>

      <Lightbox
        photos={photos.map((p) => ({ src: p.src, alt: p.alt }))}
        index={lightbox}
        onIndexChange={setLightbox}
        onClose={() => setLightbox(null)}
      />

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Edit memory details</DialogTitle>
            <DialogDescription>
              Anyone in the class can fix the facts — the date, the place, who was there. Signed
              paragraphs stay untouched.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <Label htmlFor="e-title">Title</Label>
              <Input
                id="e-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="e-date">Date it happened</Label>
                <Input
                  id="e-date"
                  type="date"
                  value={form.eventDate}
                  onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="e-end">End date</Label>
                <Input
                  id="e-end"
                  type="date"
                  value={form.eventDateEnd}
                  onChange={(e) => setForm({ ...form, eventDateEnd: e.target.value })}
                  className="mt-1.5"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="e-loc">Place</Label>
              <Input
                id="e-loc"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="mt-1.5"
                placeholder="Big Sur, California"
              />
            </div>
            <div>
              <Label>Who was there</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {membersOfClass(state, book.id).map((m) => {
                  const on = form.participantIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setForm({
                          ...form,
                          participantIds: on
                            ? form.participantIds.filter((id) => id !== m.id)
                            : [...form.participantIds, m.id],
                        })
                      }
                      className={
                        on
                          ? "rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs"
                          : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                      }
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Label>Tags</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from(new Set([...allTags, ...form.tags])).map((t) => {
                  const on = form.tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setForm({
                          ...form,
                          tags: on ? form.tags.filter((x) => x !== t) : [...form.tags, t],
                        })
                      }
                      className={
                        on
                          ? "rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground"
                          : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                      }
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit">Save details</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
