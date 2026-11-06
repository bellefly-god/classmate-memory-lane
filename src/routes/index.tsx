import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Camera, Heart, MailOpen, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AvatarStack } from "@/components/yearbook/avatar";
import { Kicker, PageShell, Photo, Tag } from "@/components/yearbook/ui";
import { classById, membersOfClass, recentlyAdded, useStore } from "@/lib/store";
import { formatDate } from "@/lib/format";
import { photos } from "@/lib/yearbook-data";
import { PRIMARY_SAMPLE_ID, SITE_URL } from "@/lib/sample-books";
import { revealDelay } from "@/lib/reveal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Digital Yearbook for Your Class | OurYearbook" },
      {
        name: "description",
        content:
          "Create a private online yearbook with classmates. Share graduation photos, collect reunion stories, and write letters to your future selves.",
      },
      { property: "og:title", content: "Digital Yearbook for Your Class | OurYearbook" },
      {
        property: "og:description",
        content:
          "A private online yearbook for graduation photos, reunion stories, and future letters.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Digital Yearbook for Your Class | OurYearbook" },
      {
        name: "twitter:description",
        content: "Keep your class photos, stories, and future letters together.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "OurYearbook",
          url: `${SITE_URL}/`,
          inLanguage: "en",
          description:
            "A private digital yearbook for class photos, shared stories, and future letters.",
        }),
      },
    ],
  }),
  component: Home,
});

const values = [
  {
    icon: Users,
    title: "Belonging",
    body: "A class only sees its own book. No public feed, no strangers, no algorithm deciding what your class remembers.",
  },
  {
    icon: Heart,
    title: "Storytelling",
    body: "Everyone signs their own paragraph. Your version of the night sits next to your friend's version — never overwriting it.",
  },
  {
    icon: MailOpen,
    title: "Revisit",
    body: "Anniversaries bring the old pages back, and future letters wait until the date you chose to open them.",
  },
];

function Home() {
  const { state } = useStore();
  const book = classById(state, PRIMARY_SAMPLE_ID);
  const members = book ? membersOfClass(state, book.id) : [];
  const preview = book ? recentlyAdded(state, book.id, 3) : [];

  return (
    <main>
      {/* Hero */}
      <section className="relative isolate overflow-hidden border-b border-border">
        <div className="absolute inset-0 -z-10">
          <img
            src={photos.classHero}
            alt="Classmates watching the sunset together"
            className="cover-drift h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#12180f]/85 via-[#12180f]/55 to-[#12180f]/10" />
        </div>
        <PageShell className="flex min-h-[600px] flex-col justify-center py-16 text-[#f6f1e6] md:min-h-[680px]">
          <div className="max-w-3xl animate-fade-up">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#f6f1e6]/70 sm:text-[11px] sm:tracking-[0.36em]">
              A private digital yearbook · Written together
            </p>
            <h1 className="mt-5 font-serif text-4xl italic leading-[1.05] sm:text-5xl md:text-6xl">
              The yearbook your class
              <br className="hidden sm:block" /> keeps writing.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#f6f1e6]/85 md:text-lg">
              One book, one class, one long conversation. Add a photo the day it happens, come back
              four years later with the story you forgot to tell, and let the pages grow.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="bg-accent text-accent-foreground hover:bg-accent/90"
              >
                <Link to="/classes/new">
                  Create a Class Yearbook <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-[#f6f1e6]/60 bg-transparent text-[#f6f1e6] hover:bg-[#f6f1e6]/10 hover:text-[#f6f1e6]"
              >
                <Link to="/classes/$classId" params={{ classId: PRIMARY_SAMPLE_ID }}>
                  Browse the sample book
                </Link>
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-4 text-sm text-[#f6f1e6]/85">
              <AvatarStack ids={members.slice(0, 5).map((m) => m.id)} />
              <span>{members.length} fictional classmates in the sample book</span>
            </div>
          </div>
        </PageShell>
      </section>

      {/* Preview */}
      <PageShell className="py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Kicker>A sample yearbook</Kicker>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl">
              {book?.title ?? "The World in One Classroom"}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {book?.school} · Class of {book?.classOf} — fictional demo content you can browse
              freely.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/classes/$classId" params={{ classId: PRIMARY_SAMPLE_ID }}>
              Open the whole book <ArrowRight />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {preview.map((m, i) => (
            <Link
              key={m.id}
              to="/classes/$classId/memories/$memoryId"
              params={{ classId: m.classId, memoryId: m.id }}
              className="group block"
              data-reveal
              style={revealDelay(i)}
            >
              <div className={i === 1 ? "md:mt-10" : ""}>
                <Photo
                  src={m.cover}
                  alt={m.title}
                  rotate={i % 2 ? "1.2deg" : "-1.2deg"}
                  imgClassName="aspect-[4/5] transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <p className="mt-4 font-serif text-xl">{m.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDate(m.eventDate)}
                  {m.location ? ` · ${m.location}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.tags.map((t) => (
                    <Tag key={t}>{t}</Tag>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </PageShell>

      {/* Values */}
      <section className="border-y border-border bg-card/60">
        <PageShell className="grid gap-10 py-16 md:grid-cols-3 md:py-20">
          {values.map((v, i) => (
            <div key={v.title} data-reveal style={revealDelay(i)}>
              <v.icon className="h-6 w-6 text-accent" strokeWidth={1.5} />
              <h3 className="mt-4 font-serif text-2xl">{v.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.body}</p>
            </div>
          ))}
        </PageShell>
      </section>

      {/* How it works */}
      <PageShell className="py-16 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div data-reveal>
            <Kicker>How a book gets written</Kicker>
            <h2 className="mt-2 font-serif text-3xl leading-tight md:text-4xl">
              Start with a class. Add one memory. Then let everyone else in.
            </h2>
            <ol className="mt-8 space-y-6">
              {[
                {
                  t: "Create the class space",
                  d: "School, graduation year, a name for the book. You get an invite link nobody outside the class can use.",
                },
                {
                  t: "Everyone adds their side",
                  d: "Each memory holds photos, the date it happened, who was there, and a signed paragraph from every classmate who remembers it.",
                },
                {
                  t: "The book keeps growing",
                  d: "New uploads land in the year they happened. Anniversaries bring old pages back, and future letters wait for their date.",
                },
              ].map((s, i) => (
                <li key={s.t} className="flex gap-4">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium">{s.t}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid grid-cols-2 gap-4" data-reveal style={revealDelay(1)}>
            <Photo
              src={photos.graduation}
              alt="Graduates throwing caps"
              rotate="-1.5deg"
              imgClassName="aspect-[4/5]"
            />
            <Photo
              src={photos.bigsur}
              alt="Friends at the coast"
              rotate="2deg"
              className="mt-8"
              imgClassName="aspect-[4/5]"
            />
            <div className="col-span-2 mt-2 flex flex-wrap items-center gap-4">
              <Button asChild size="lg">
                <Link to="/classes/new">
                  <Camera /> Start your class book
                </Link>
              </Button>
              <Link
                to="/auth"
                className="text-sm font-medium text-primary underline underline-offset-4"
              >
                Sign in to your class book →
              </Link>
            </div>
          </div>
        </div>
      </PageShell>
      <PageShell className="border-t border-border py-16 md:py-20">
        <Kicker>Before you start</Kicker>
        <h2 className="mt-3 font-serif text-3xl">An online yearbook, beyond graduation</h2>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-medium">What is a digital yearbook?</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              A digital yearbook is a shared class memory book online, not a PDF copy of a printed
              one. Classmates add photos and signed stories, and every page is filed under the year
              the event actually happened. A story written years later still sits beside the ones
              written at the time, so the book keeps growing long after graduation.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Can we use it for a class reunion?</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Yes — a class reunion is one of the reasons the book stays open. Add old graduation
              photos and new reunion photos to the same pages, then let everyone write what they
              remember about those days. Each upload lands in the year it was taken, so years of the
              class stay in one place instead of scattered across group chats.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Can we make a digital time capsule?</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Yes. Think of it as a digital time capsule: a letter that stays sealed until the
              opening date you choose — one, three, five or ten years from now. Write a letter to a
              classmate or to your future self, and the letter waits in the book until that date.
              A draft is kept in your browser while you write.
            </p>
          </div>
        </div>
      </PageShell>
    </main>
  );
}
