import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Camera, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvatarStack } from "@/components/yearbook/avatar";
import { classById, memoriesInYear, members, recentlyAdded } from "@/lib/yearbook-data";

export const Route = createFileRoute("/classes/$classId/")({
  loader: ({ params }) => {
    const book = classById(params.classId);
    if (!book) throw notFound();
    return { book };
  },
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.book.title} — ${loaderData.book.school} Class of ${loaderData.book.classOf}` : "Class yearbook";
    const d = "Our class yearbook: shared memories, year by year.";
    return {
      meta: [
        { title: `${t} | OurYearbook` },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => <p className="p-12 text-center text-muted-foreground">This yearbook doesn't exist or you don't have access.</p>,
  component: ClassHome,
});

function ClassHome() {
  const { book } = Route.useLoaderData();
  const recent = recentlyAdded().slice(0, 3);
  const revisit = recentlyAdded().find((m) => m.id === "last-summer")!;
  const invite = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/join/demo-invite`);
    toast("Invite link copied (demo link).");
  };

  return (
    <main className="pb-24">
      {/* Cover */}
      <section className="relative isolate min-h-[560px] overflow-hidden md:min-h-[640px]">
        <img src={book.cover} alt={`${book.school} class photo`} width={1600} height={912} className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-overlay/75 via-overlay/35 to-transparent" />
        <div className="mx-auto flex min-h-[560px] max-w-[1440px] flex-col justify-end gap-6 px-4 pb-10 text-overlay-foreground md:min-h-[640px] md:px-8 md:pb-14">
          <div className="animate-fade-up max-w-xl">
            <p className="text-xs uppercase tracking-[0.3em] opacity-80">A yearbook · demo class</p>
            <h1 className="mt-3 font-serif text-5xl italic leading-[1.05] md:text-7xl">{book.title}</h1>
            <p className="mt-4 font-serif text-2xl">{book.school}</p>
            <p className="font-serif text-xl opacity-90">Class of {book.classOf}</p>
            <p className="mt-4 font-hand text-2xl leading-tight opacity-90">Different paths, same memories.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <AvatarStack ids={members.slice(0, 5).map((m) => m.id)} extra={book.memberCount - 5} />
            <span className="text-sm">{book.memberCount} classmates</span>
            <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
              <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => toast("Add a Memory form arrives in the next step (demo).")}>
                <Camera /> Add a Memory
              </Button>
              <Button size="lg" variant="outline" className="border-overlay-foreground/60 bg-transparent text-overlay-foreground hover:bg-overlay-foreground/10 hover:text-overlay-foreground" onClick={invite}>
                <UserPlus /> Invite Classmates
              </Button>
            </div>
          </div>
        </div>
        <div className="absolute right-10 top-10 hidden w-44 rotate-6 bg-card p-2 pb-8 shadow-[var(--shadow-photo)] lg:block">
          <img src={book.chapters[0]?.photos[1] ?? book.cover} alt="School building" className="aspect-square w-full object-cover" loading="lazy" />
          <p className="mt-2 text-center font-hand text-lg text-ink">Class of {book.classOf} ♡</p>
        </div>
      </section>

      {/* Revisit */}
      <section className="mx-auto grid max-w-[1440px] gap-10 px-4 py-16 md:px-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="font-serif text-3xl">Recently Added</h2>
          <p className="mt-1 text-sm text-muted-foreground">Newest uploads first — each stays in the year it happened.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            {recent.map((m) => (
              <Link key={m.id} to="/classes/$classId/memories/$memoryId" params={{ classId: book.id, memoryId: m.id }} className="group block">
                <div className="overflow-hidden">
                  <img src={m.cover} alt={m.title} loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <p className="mt-3 font-serif text-lg leading-snug">{m.title}</p>
                <p className="text-xs text-muted-foreground">{m.eventDateLabel} · added {new Date(m.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>
              </Link>
            ))}
          </div>
        </div>
        <Link to="/classes/$classId/memories/$memoryId" params={{ classId: book.id, memoryId: revisit.id }} className="group relative block overflow-hidden bg-primary text-primary-foreground">
          <img src={revisit.cover} alt="" loading="lazy" className="h-64 w-full object-cover opacity-80 transition-opacity group-hover:opacity-100 lg:h-80" />
          <div className="p-6">
            <p className="text-xs uppercase tracking-[0.25em] opacity-70">Worth Revisiting</p>
            <p className="mt-2 font-serif text-2xl">{revisit.title}</p>
            <p className="mt-1 text-sm opacity-80">{revisit.eventDateLabel} · {revisit.location}</p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium">Relive this memory <ArrowRight className="h-4 w-4" /></span>
          </div>
        </Link>
      </section>

      {/* Years */}
      <section className="mx-auto max-w-[1440px] px-4 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-4xl md:text-5xl">Our Years Together</h2>
            <p className="mt-2 text-muted-foreground">A collection of moments, big and small, that made our journey special.</p>
          </div>
          <p className="font-hand text-2xl text-accent">Scroll through our story ↓</p>
        </div>
        <ol className="mt-12 space-y-16 border-l border-border pl-6 md:pl-10">
          {book.chapters.map((ch, i) => {
            const count = memoriesInYear(ch.year).length;
            return (
              <li key={ch.year} className="relative grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
                <span className="absolute -left-[31px] top-4 h-3 w-3 rounded-full bg-primary md:-left-[47px]" />
                <div>
                  <p className="font-serif text-5xl">{ch.year}</p>
                  <p className="mt-2 font-serif text-xl">{ch.title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{ch.blurb}</p>
                  <Button className="mt-5" size="sm" onClick={() => toast(`The ${ch.year} chapter page arrives in the next step.`)}>
                    Explore this year · {count} {count === 1 ? "memory" : "memories"} <ArrowRight />
                  </Button>
                </div>
                <div className={`grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr] ${i % 2 ? "sm:grid-cols-[1fr_2fr_1fr]" : ""}`}>
                  {ch.photos.map((src, j) => (
                    <img
                      key={j}
                      src={src}
                      alt={`${ch.year} memory`}
                      loading="lazy"
                      className={`w-full bg-card object-cover p-1.5 shadow-[var(--shadow-photo)] ${j === 0 ? "col-span-2 aspect-[16/10] sm:col-span-1 sm:aspect-auto sm:h-64" : "aspect-square sm:aspect-auto sm:h-64"} ${j % 2 ? "-rotate-1" : "rotate-1"}`}
                    />
                  ))}
                  <p className="col-span-2 rotate-[-2deg] bg-paper p-4 text-center font-hand text-xl text-ink shadow-[var(--shadow-photo)] sm:col-span-3 sm:ml-auto sm:w-64">
                    {ch.note} ♡
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Footer entries */}
      <section className="mx-auto mt-20 grid max-w-[1440px] gap-6 px-4 md:grid-cols-2 md:px-8">
        <div className="border border-border bg-card p-8">
          <h3 className="font-serif text-2xl">Classmates</h3>
          <div className="mt-4"><AvatarStack ids={members.map((m) => m.id)} extra={book.memberCount - members.length} /></div>
          <p className="mt-4 text-sm text-muted-foreground">Only classmates who joined and chose to be shown appear here.</p>
        </div>
        <div className="bg-paper p-8">
          <h3 className="font-serif text-2xl">Future Letters</h3>
          <p className="mt-2 text-sm text-muted-foreground">Write a letter to a classmate that opens years from now.</p>
          <Button variant="outline" className="mt-4" onClick={() => toast("Future Letters arrive in a later step (demo).")}>Write a letter</Button>
        </div>
      </section>
    </main>
  );
}
