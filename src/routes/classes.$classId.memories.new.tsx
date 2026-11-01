import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, Camera, Info } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhotoUploader } from "@/components/yearbook/photo-uploader";
import { MemberAvatar } from "@/components/yearbook/avatar";
import { DemoNote, EmptyState, Kicker, PageShell } from "@/components/yearbook/ui";
import { classById, membersOfClass, memoriesOfClass, useStore } from "@/lib/store";
import { allTags } from "@/lib/yearbook-data";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/classes/$classId/memories/new")({
  head: () => ({
    meta: [
    { name: "robots", content: "noindex" },
      { title: "Add a memory | OurYearbook" },
      {
        name: "description",
        content: "Add one moment to the class yearbook: a title, the date it happened, photos and your version of the story.",
      },
    ],
  }),
  component: gate("Adding a memory", NewMemory),
});

type FormErrors = { title?: string; eventDate?: string; eventDateEnd?: string };

function NewMemory() {
  const { classId } = Route.useParams();
  const { state, me, actions } = useStore();
  const navigate = useNavigate();

  const book = classById(state, classId);
  const members = book ? membersOfClass(state, book.id) : [];
  const existing = book ? memoriesOfClass(state, book.id) : [];

  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventDateEnd, setEventDateEnd] = useState("");
  const [location, setLocation] = useState("");
  const [story, setStory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([me.id]);
  const [photoSrcs, setPhotoSrcs] = useState<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const duplicates = useMemo(() => {
    const t = title.trim().toLowerCase();
    if (t.length < 4) return [];
    return existing.filter(
      (m) =>
        m.title.toLowerCase().includes(t.slice(0, 12)) ||
        (eventDate && m.eventDate === eventDate) ||
        (t.length > 6 && m.title.toLowerCase().split(" ").some((w) => w.length > 4 && t.includes(w))),
    );
  }, [title, eventDate, existing]);

  if (!book) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            title="Class not found"
            body="You need to be a member of a class to add a memory to it."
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

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Give the memory a title — even a plain one works.";
    if (!eventDate) next.eventDate = "Add the date it happened, not today's date.";
    if (eventDateEnd && eventDate && eventDateEnd < eventDate)
      next.eventDateEnd = "The end date can't be before the start date.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    const id = await actions.createMemory({
      classId: book.id,
      title: title.trim(),
      eventDate,
      eventDateEnd: eventDateEnd || undefined,
      location: location.trim() || undefined,
      tags,
      participantIds,
      story,
      photoSrcs,
    });
    setSaving(false);
    if (!id) return;
    toast("Memory added to the class book.");
    navigate({ to: "/classes/$classId/memories/$memoryId", params: { classId: book.id, memoryId: id } });
  };

  return (
    <main className="pb-20">
      <PageShell className="max-w-3xl pt-8 md:pt-10">
        <Link
          to="/classes/$classId"
          params={{ classId: book.id }}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {book.title}
        </Link>

        <div className="mt-6">
          <Kicker>New page</Kicker>
          <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Add a memory</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Three things matter most: a title, the date it happened, and a photo if you have one. A
            memory with only words is still a memory.
          </p>
        </div>

        <form onSubmit={submit} className="mt-10 space-y-8">
          <div className="space-y-5">
            <div>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Our Last Summer Together"
                className="mt-1.5"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "title-error" : undefined}
              />
              {errors.title ? (
                <p id="title-error" className="mt-1.5 text-xs text-destructive">
                  {errors.title}
                </p>
              ) : null}
            </div>

            {duplicates.length > 0 ? (
              <div className="flex gap-3 border border-accent/50 bg-accent/10 p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-foreground" />
                <div className="text-sm">
                  <p className="font-medium">This might already be in the book.</p>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {duplicates.slice(0, 2).map((d) => (
                      <li key={d.id}>
                        <Link
                          to="/classes/$classId/memories/$memoryId"
                          params={{ classId: book.id, memoryId: d.id }}
                          className="underline underline-offset-4 hover:text-foreground"
                        >
                          {d.title}
                        </Link>{" "}
                        · {formatDate(d.eventDate)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-muted-foreground">
                    Better to add your paragraph to the existing page than to start a second one.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="eventDate">Date it happened *</Label>
                <Input
                  id="eventDate"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1.5"
                  aria-invalid={Boolean(errors.eventDate)}
                  aria-describedby={errors.eventDate ? "date-error" : undefined}
                />
                {errors.eventDate ? (
                  <p id="date-error" className="mt-1.5 text-xs text-destructive">
                    {errors.eventDate}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    This decides which year chapter the memory lives in.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="eventDateEnd">End date (optional)</Label>
                <Input
                  id="eventDateEnd"
                  type="date"
                  value={eventDateEnd}
                  onChange={(e) => setEventDateEnd(e.target.value)}
                  className="mt-1.5"
                  aria-describedby={errors.eventDateEnd ? "end-error" : undefined}
                />
                {errors.eventDateEnd ? (
                  <p id="end-error" className="mt-1.5 text-xs text-destructive">
                    {errors.eventDateEnd}
                  </p>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="location">Place (optional)</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Big Sur, California"
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Photos</legend>
            <div className="mt-2">
              <PhotoUploader value={photoSrcs} onChange={setPhotoSrcs} max={6} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The first photo becomes the cover of this memory.
            </p>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium">Who was there</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {members.map((m) => {
                const on = participantIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setParticipantIds(toggle(participantIds, m.id))}
                    aria-pressed={on}
                    className={
                      on
                        ? "flex items-center gap-2 rounded-full border border-primary bg-primary/10 py-1 pl-1 pr-3 text-sm"
                        : "flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-3 text-sm text-muted-foreground hover:border-foreground/30"
                    }
                  >
                    <MemberAvatar id={m.id} className="h-6 w-6 text-[10px]" />
                    {m.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium">Tags</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {allTags.map((t) => {
                const on = tags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTags(toggle(tags, t))}
                    aria-pressed={on}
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
              {tags
                .filter((t) => !allTags.includes(t))
                .map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTags(toggle(tags, t))}
                    className="rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground"
                  >
                    {t} ×
                  </button>
                ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                placeholder="Add your own tag"
                className="max-w-56"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const v = customTag.trim();
                    if (v && !tags.includes(v)) setTags([...tags, v]);
                    setCustomTag("");
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const v = customTag.trim();
                  if (v && !tags.includes(v)) setTags([...tags, v]);
                  setCustomTag("");
                }}
                disabled={!customTag.trim()}
              >
                Add
              </Button>
            </div>
          </fieldset>

          <div>
            <Label htmlFor="story">Your side of the story (optional)</Label>
            <Textarea
              id="story"
              value={story}
              onChange={(e) => setStory(e.target.value)}
              placeholder="What do you remember? Small details are the ones people come back for."
              className="mt-1.5 min-h-36"
            />
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Your paragraph is signed with your name. Classmates add their own underneath — nobody
              overwrites anyone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button type="submit" size="lg" disabled={saving}>
              <Camera /> {saving ? "Saving…" : "Add this memory"}
            </Button>
            <Button asChild variant="ghost">
              <Link to="/classes/$classId" params={{ classId: book.id }}>
                Cancel
              </Link>
            </Button>
          </div>
          <DemoNote>
            Photos are resized in your browser and uploaded to Cloudflare R2; the memory itself is
            saved in D1. The event date is the day it happened — it never changes to today.
          </DemoNote>
        </form>
      </PageShell>
    </main>
  );
}
