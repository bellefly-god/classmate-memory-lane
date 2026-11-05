import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Kicker, PageShell, Photo, Tag } from "@/components/yearbook/ui";
import { AvatarStack } from "@/components/yearbook/avatar";
import {
  chaptersOfClass,
  classById,
  memoriesOfClass,
  memoriesOfYear,
  photoCount,
  storyCount,
  useStore,
} from "@/lib/store";
import { formatDate, formatEventRange, plural } from "@/lib/format";
import { indexableSampleContent, sampleBookUrl, SITE_URL } from "@/lib/sample-books";

export const Route = createFileRoute("/classes/$classId/years/$year")({
  head: ({ params, matches }) => {
    const sample = indexableSampleContent(params.classId, matches);
    const year = /^\d{4}$/.test(params.year) ? Number(params.year) : NaN;
    const memories = sample?.memories.filter((memory) => memory.year === year);
    if (!sample || !memories?.length) {
      return {
        meta: [
          { name: "robots", content: "noindex, nofollow" },
          { title: "Year chapter | OurYearbook" },
          { name: "description", content: "A year chapter from a private class yearbook." },
        ],
      };
    }
    const chapter = sample.chapters.find((item) => item.year === year);
    const title = `${year}${chapter ? `: ${chapter.title}` : " memories"} · ${sample.book.school} | OurYearbook`;
    const description = `Browse ${memories.length} memories from ${year} in the fictional ${sample.book.school} sample yearbook. ${chapter?.blurb ?? "Explore the class photos and shared stories from this year."}`;
    const url = `${sampleBookUrl(sample.book)}/years/${year}`;
    return {
      meta: [
        { name: "robots", content: "index, follow" },
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "website" },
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
  component: YearChapter,
});

function YearChapter() {
  const { classId, year } = Route.useParams();
  const { state } = useStore();
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const book = classById(state, classId);
  const yearNumber = Number(year);
  const memories = useMemo(
    () => (book ? memoriesOfYear(state, book.id, yearNumber) : []),
    [state, book, yearNumber],
  );
  const chapters = book ? chaptersOfClass(state, book.id) : [];
  const chapter = chapters.find((c) => c.year === yearNumber);

  const tags = useMemo(
    () => Array.from(new Set(memories.flatMap((m) => m.tags))).sort(),
    [memories],
  );
  const filtered = activeTag ? memories.filter((m) => m.tags.includes(activeTag)) : memories;

  const sortedYears = book ? [...chapters].map((c) => c.year).sort((a, b) => a - b) : [];
  const prevYear = sortedYears.filter((y) => y < yearNumber).pop();
  const nextYear = sortedYears.find((y) => y > yearNumber);

  if (!book) {
    return (
      <main className="pb-20">
        <PageShell className="max-w-xl pt-20">
          <EmptyState
            title="This year isn't available"
            body="The class link may be wrong, or you haven't joined this class yet."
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

  return (
    <main className="pb-20">
      <PageShell className="pt-8 md:pt-10">
        <Link
          to="/classes/$classId"
          params={{ classId: book.id }}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {book.title} · {book.school}
        </Link>

        <div className="mt-8 grid gap-8 border-b border-border pb-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <Kicker>Year chapter</Kicker>
            <h1 className="mt-2 font-serif text-6xl leading-none md:text-7xl">{yearNumber}</h1>
            <p className="mt-3 font-serif text-2xl">{chapter?.title ?? `Class of ${yearNumber}`}</p>
            <p className="mt-2 max-w-xl text-muted-foreground">
              {chapter?.blurb ?? "Everything the class remembers from this year."}
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              {plural(memories.length, "memory", "memories")} ·{" "}
              {plural(
                memories.reduce((n, m) => n + storyCount(m), 0),
                "story",
                "stories",
              )}{" "}
              ·{" "}
              {plural(
                memories.reduce((n, m) => n + photoCount(m), 0),
                "photo",
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {prevYear ? (
              <Button asChild variant="outline" size="sm">
                <Link
                  to="/classes/$classId/years/$year"
                  params={{ classId: book.id, year: String(prevYear) }}
                >
                  <ArrowLeft /> {prevYear}
                </Link>
              </Button>
            ) : null}
            {nextYear ? (
              <Button asChild variant="outline" size="sm">
                <Link
                  to="/classes/$classId/years/$year"
                  params={{ classId: book.id, year: String(nextYear) }}
                >
                  {nextYear} <ArrowRight />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        {tags.length > 1 ? (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Filter
            </span>
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className={
                activeTag === null
                  ? "rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground"
                  : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
              }
            >
              All
            </button>
            {tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTag(activeTag === t ? null : t)}
                className={
                  activeTag === t
                    ? "rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground"
                    : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {t}
              </button>
            ))}
          </div>
        ) : null}

        {memories.length === 0 ? (
          <EmptyState
            className="mt-10"
            title={`Nothing filed under ${yearNumber} yet`}
            body="If something happened this year, add it — the year chapter is created automatically from the event date."
            action={
              <Button asChild>
                <Link to="/classes/$classId/memories/new" params={{ classId: book.id }}>
                  Add a memory from {yearNumber}
                </Link>
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            className="mt-10"
            title={`No ${activeTag} memories in ${yearNumber}`}
            body="Try another tag, or clear the filter."
            action={
              <Button variant="outline" onClick={() => setActiveTag(null)}>
                Clear filter
              </Button>
            }
          />
        ) : (
          <ol className="mt-12 space-y-16">
            {filtered.map((m, i) => (
              <li
                key={m.id}
                className={`grid gap-8 border-b border-border pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center ${
                  i % 2 ? "lg:[&>*:first-child]:order-2" : ""
                }`}
              >
                <div>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {formatEventRange(m.eventDate, m.eventDateEnd)}
                    </span>
                    {m.location ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" /> {m.location}
                      </span>
                    ) : null}
                  </p>
                  <h2 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                    <Link
                      to="/classes/$classId/memories/$memoryId"
                      params={{ classId: book.id, memoryId: m.id }}
                      className="hover:underline hover:decoration-accent hover:underline-offset-4"
                    >
                      {m.title}
                    </Link>
                  </h2>
                  {m.stories[0] ? (
                    <p className="mt-3 max-w-xl font-serif text-lg leading-relaxed text-ink/85">
                      “{m.stories[0].text.slice(0, 180)}
                      {m.stories[0].text.length > 180 ? "…" : ""}”
                    </p>
                  ) : null}
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <AvatarStack
                      ids={m.participantIds.slice(0, 5)}
                      extra={Math.max(m.participantIds.length - 5, 0)}
                    />
                    <span className="text-xs text-muted-foreground">
                      {plural(m.stories.length, "story", "stories")} ·{" "}
                      {plural(photoCount(m), "photo")}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {m.tags.map((t) => (
                      <Tag key={t}>{t}</Tag>
                    ))}
                  </div>
                  <Button asChild variant="outline" size="sm" className="mt-6">
                    <Link
                      to="/classes/$classId/memories/$memoryId"
                      params={{ classId: book.id, memoryId: m.id }}
                    >
                      Read the stories <ArrowRight />
                    </Link>
                  </Button>
                </div>
                <Link
                  to="/classes/$classId/memories/$memoryId"
                  params={{ classId: book.id, memoryId: m.id }}
                  className="block"
                >
                  {m.cover ? (
                    <Photo
                      src={m.cover}
                      alt={m.title}
                      rotate={i % 2 ? "-1.2deg" : "1.2deg"}
                      imgClassName="aspect-[4/3] transition-transform duration-500 hover:scale-[1.02]"
                      caption={
                        book?.isSample
                          ? formatDate(m.eventDate)
                          : `${formatDate(m.eventDate)} · added ${formatDate(m.createdAt)}`
                      }
                    />
                  ) : (
                    <div className="grid aspect-[4/3] place-items-center bg-secondary font-serif text-2xl text-muted-foreground">
                      {m.title}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Sorted by the date it happened, not the date it was uploaded.
          </p>
          <Button asChild variant="ghost">
            <Link to="/classes/$classId" params={{ classId: book.id }}>
              Back to the whole book <ArrowRight />
            </Link>
          </Button>
        </div>
      </PageShell>
    </main>
  );
}
