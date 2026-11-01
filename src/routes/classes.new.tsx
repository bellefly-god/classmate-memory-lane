import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { gate } from "@/components/yearbook/require-account";
import { useState } from "react";
import { ArrowRight, Check, Copy, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kicker, PageShell } from "@/components/yearbook/ui";
import { PhotoUploader } from "@/components/yearbook/photo-uploader";
import { useStore } from "@/lib/store";
import { photos } from "@/lib/yearbook-data";

export const Route = createFileRoute("/classes/new")({
  head: () => ({
    meta: [
    { name: "robots", content: "noindex" },
      { title: "Create a class yearbook | OurYearbook" },
      {
        name: "description",
        content: "Name your school and graduation year, pick a cover, and start a private class yearbook.",
      },
    ],
  }),
  component: gate("Creating a class", CreateClass),
});

const coverOptions = [
  { src: photos.classHero, label: "Sunset field" },
  { src: photos.graduation, label: "Graduation" },
  { src: photos.bigsur, label: "Coast" },
  { src: photos.school, label: "School building" },
];

const defaultCover = coverOptions[0]?.src ?? photos.classHero;

type FormErrors = { school?: string; classOf?: string };

function CreateClass() {
  const { actions } = useStore();
  const navigate = useNavigate();
  const [school, setSchool] = useState("");
  const [classOf, setClassOf] = useState("2027");
  const [className, setClassName] = useState("");
  const [title, setTitle] = useState("The Days We Shared");
  const [cover, setCover] = useState(defaultCover);
  const [privacy, setPrivacy] = useState<"invite-only" | "classmates-only">("invite-only");
  const [errors, setErrors] = useState<FormErrors>({});
  const [created, setCreated] = useState<{ id: string; token: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: FormErrors = {};
    if (!school.trim()) next.school = "Add the school name so classmates recognise the book.";
    const year = Number(classOf);
    if (!year || year < 1950 || year > 2100) next.classOf = "Enter a graduation year between 1950 and 2100.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    const result = await actions.createClass({
      school: school.trim(),
      classOf: year,
      name: className.trim(),
      title: title.trim() || `${school.trim()} · Class of ${year}`,
      privacy,
      cover,
    });
    setSaving(false);
    if (!result) return;
    setCreated({ id: result.id, token: result.inviteToken });
    toast("Class created. Invite link ready to share.");
  };

  const inviteUrl = created
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/join/${created.token}`
    : "";

  if (created) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-2xl pt-16">
          <div className="border border-border bg-card p-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="h-5 w-5" />
            </span>
            <h1 className="mt-4 font-serif text-3xl">The book exists. Now fill the first page.</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Only people with this link can join. You can share it with your class group chat —
              nothing here is public.
            </p>

            <div className="mt-6 border border-border bg-background p-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Invite link</p>
              <p className="mt-1 break-all text-sm">{inviteUrl}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteUrl);
                    setCopied(true);
                    toast("Invite link copied.");
                  } catch {
                    toast("Copy failed — select the link and copy it manually.");
                  }
                }}
              >
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy invite link"}
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/classes/$classId/memories/new" params={{ classId: created.id }}>
                  Add the first memory <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/classes/$classId" params={{ classId: created.id }}>
                  Open the yearbook
                </Link>
              </Button>
            </div>
          </div>
        </PageShell>
      </main>
    );
  }

  return (
    <main className="pb-20">
      <PageShell className="max-w-3xl pt-10 md:pt-14">
        <Kicker>New class space</Kicker>
        <h1 className="mt-2 font-serif text-4xl leading-tight md:text-5xl">Start a class yearbook</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Four details are enough. You can rename the book, change the cover or invite more people
          at any time.
        </p>

        <form onSubmit={submit} className="mt-10 space-y-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="school">School or university *</Label>
              <Input
                id="school"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="Riverside High School"
                className="mt-1.5"
                aria-invalid={Boolean(errors.school)}
                aria-describedby={errors.school ? "school-error" : undefined}
              />
              {errors.school ? (
                <p id="school-error" className="mt-1.5 text-xs text-destructive">
                  {errors.school}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="classOf">Graduation year *</Label>
              <Input
                id="classOf"
                inputMode="numeric"
                value={classOf}
                onChange={(e) => setClassOf(e.target.value)}
                className="mt-1.5"
                aria-invalid={Boolean(errors.classOf)}
                aria-describedby={errors.classOf ? "year-error" : undefined}
              />
              {errors.classOf ? (
                <p id="year-error" className="mt-1.5 text-xs text-destructive">
                  {errors.classOf}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="className">Class or homeroom (optional)</Label>
              <Input
                id="className"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Homeroom 12B"
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="title">Book title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5"
                placeholder="The Days We Shared"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                This is the line printed across the cover. Short and a little nostalgic works best.
              </p>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Cover photo</legend>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {coverOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setCover(opt.src)}
                  aria-pressed={cover === opt.src}
                  className={
                    cover === opt.src
                      ? "relative overflow-hidden ring-2 ring-primary ring-offset-2 ring-offset-background"
                      : "relative overflow-hidden opacity-80 transition-opacity hover:opacity-100"
                  }
                >
                  <img src={opt.src} alt={opt.label} className="aspect-[4/3] w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-overlay/60 px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-overlay-foreground">
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <p className="text-xs text-muted-foreground">Or use your own cover photo</p>
              <div className="mt-2">
                <PhotoUploader
                  value={coverOptions.some((c) => c.src === cover) ? [] : [cover]}
                  onChange={(next) => setCover(next[next.length - 1] ?? defaultCover)}
                  max={1}
                  hint="One photo. It is resized in your browser, then uploaded to Cloudflare R2."
                />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium">Who can see this book</legend>
            <div className="mt-3 space-y-3">
              {[
                {
                  id: "invite-only" as const,
                  title: "Invite only",
                  body: "Only people with the invite link can join and read the pages. Recommended.",
                },
                {
                  id: "classmates-only" as const,
                  title: "Classmates only",
                  body: "Anyone with a school email can request to join; you approve each request.",
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={
                    privacy === opt.id
                      ? "flex cursor-pointer gap-3 border border-primary bg-card p-4"
                      : "flex cursor-pointer gap-3 border border-border p-4 hover:bg-card"
                  }
                >
                  <input
                    type="radio"
                    name="privacy"
                    value={opt.id}
                    checked={privacy === opt.id}
                    onChange={() => setPrivacy(opt.id)}
                    className="mt-1 accent-[var(--color-primary)]"
                  />
                  <span>
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {opt.title}
                      {opt.id === "invite-only" ? <Lock className="h-3.5 w-3.5 text-accent" /> : null}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {opt.body}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? "Creating…" : "Create the book"} <ArrowRight />
            </Button>
            <Button asChild variant="ghost">
              <Link to="/classes">Cancel</Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              The class book is created for real — your invite link works on any device.
            </p>
          </div>
        </form>
      </PageShell>
    </main>
  );
}
