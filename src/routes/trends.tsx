import { createFileRoute, Link } from "@tanstack/react-router";
import { Kicker, PageShell } from "@/components/yearbook/ui";
import { SITE_URL } from "@/lib/sample-books";

const dictionarySource = "https://www.merriam-webster.com/wordplay/new-words-in-the-dictionary";
const oxfordSource = "https://corp.oup.com/news/the-oxford-word-of-the-year-2025-is-rage-bait/";

// A dated editorial selection keeps the evidence separate from live popularity claims.
const words = [
  {
    slug: "vibe-coding",
    name: "Vibe coding",
    meaning:
      "Building software by describing what you want to an AI tool, which produces the code.",
    example:
      "“I tried vibe coding a tiny quiz for our reunion.” The phrase describes the way it was built; it does not tell you whether the result works well.",
    note: "A useful follow-up question is what the person actually made. A working project, a failed experiment, and a funny screenshot can each tell a different story.",
    source: dictionarySource,
    evidence: "Included in Merriam-Webster’s September 2026 update.",
  },
  {
    slug: "parasocial",
    name: "Parasocial",
    meaning:
      "A one-sided sense of connection with a public figure or media personality who does not know you personally.",
    example:
      "“I follow every episode, but the host has never met me.” Feeling familiar with someone on a screen is different from having a reciprocal friendship.",
    note: "When writing about a favorite creator, separate their public work from guesses about their private life. You can describe what their videos meant to you without claiming to know them.",
    source: dictionarySource,
    evidence: "Included in Merriam-Webster’s September 2026 update.",
  },
  {
    slug: "looksmaxxing",
    name: "Looksmaxxing",
    meaning:
      "Trying to improve physical appearance, often discussed as a deliberate routine online.",
    example:
      "“The group chat called his new haircut looksmaxxing.” Context matters: the same word can be a light joke or part of a much harsher conversation about appearance.",
    note: "For a photo caption, ask the person pictured what they are comfortable with. A shared joke should still feel friendly when someone reads it years later.",
    source: dictionarySource,
    evidence: "Included in Merriam-Webster’s September 2026 update.",
  },
  {
    slug: "crashout",
    name: "Crashout",
    meaning: "Slang associated with losing composure or reacting impulsively in frustration.",
    example:
      "“That printer jam nearly caused a crashout before our presentation.” Here it is an exaggerated way to describe a frustrating moment, rather than a diagnosis.",
    note: "If you save a story about an argument, add what happened afterward. The apology, repair, or laugh you shared later may matter more than the outburst.",
    source: dictionarySource,
    evidence: "Included in Merriam-Webster’s September 2026 update.",
  },
  {
    slug: "aura-farming",
    name: "Aura farming",
    meaning:
      "Deliberately presenting yourself as cool, confident, or charismatic to build an impressive image.",
    example:
      "“Standing in the rain for the album cover? Pure aura farming.” It jokes about the performance behind an effortlessly cool-looking moment.",
    note: "A caption can preserve both versions: the dramatic photo and the friend holding an umbrella just outside the frame. The behind-the-scenes detail makes the memory yours.",
    source: oxfordSource,
    evidence: "Shortlisted for Oxford’s 2025 Word of the Year.",
  },
  {
    slug: "rage-bait",
    name: "Rage bait",
    meaning: "Online material made to provoke anger and draw reactions or clicks.",
    example:
      "“That post ranks everyone’s hobbies just to start a fight.” Before replying, consider whether the author wants a conversation or simply a reaction.",
    note: "If you discuss a controversial post with friends, explain the issue in your own words. Sharing an inflammatory screenshot without context can keep the provocation going.",
    source: oxfordSource,
    evidence:
      "Oxford’s 2025 Word of the Year; its announcement reported increased usage during 2025.",
  },
];

const title = "New Internet Words: Vibe Coding, Aura Farming & More";
const description =
  "What do vibe coding, aura farming, parasocial, looksmaxxing, crashout, and rage bait mean? Read plain-English meanings, original examples, and dictionary sources.";

export const Route = createFileRoute("/trends")({
  head: () => ({
    meta: [
      { title: `${title} | OurYearbook` },
      { name: "description", content: description },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: `${SITE_URL}/trends` },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/trends` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "DefinedTermSet",
          name: title,
          description,
          url: `${SITE_URL}/trends`,
          inLanguage: "en",
          dateModified: "2026-11-05",
          hasDefinedTerm: words.map((word) => ({
            "@type": "DefinedTerm",
            name: word.name,
            description: word.meaning,
            url: `${SITE_URL}/trends#${word.slug}`,
          })),
        }),
      },
    ],
  }),
  component: TrendsPage,
});

function TrendsPage() {
  return (
    <main>
      <PageShell className="max-w-4xl py-12 md:py-20">
        <Link to="/" className="text-sm text-primary underline underline-offset-4">
          OurYearbook home
        </Link>
        <div className="mt-10">
          <Kicker>Culture notes · New internet words</Kicker>
        </div>
        <h1 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">
          Vibe coding, aura farming, and the words of online life
        </h1>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground">
          A small guide to six expressions you might meet in a feed or group chat. Find out what
          each means, see an original example, and follow the source if you want to explore further.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Reviewed <time dateTime="2026-11-05">5 November 2026</time> · By OurYearbook
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          This is an editorial selection, not a live popularity ranking. Dictionary recognition
          shows established usage; it does not measure today’s search volume. New to a dictionary
          does not necessarily mean newly invented.
        </p>
        <nav aria-label="Words in this guide" className="mt-8 flex flex-wrap gap-3">
          {words.map((word) => (
            <a
              key={word.slug}
              href={`#${word.slug}`}
              className="rounded-full border border-border px-4 py-2 text-sm text-primary hover:bg-muted"
            >
              {word.name}
            </a>
          ))}
        </nav>
        <div className="mt-12 space-y-12">
          {words.map((word) => (
            <section
              key={word.slug}
              id={word.slug}
              className="scroll-mt-24 border-t border-border pt-8"
            >
              <h2 className="font-serif text-3xl">What does {word.name.toLowerCase()} mean?</h2>
              <p className="mt-4 leading-relaxed">{word.meaning}</p>
              <h3 className="mt-5 text-sm font-semibold">In a conversation</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{word.example}</p>
              <p className="mt-4 leading-relaxed text-muted-foreground">{word.note}</p>
              <p className="mt-4 text-sm text-muted-foreground">
                {word.evidence}{" "}
                <a href={word.source} className="text-primary underline underline-offset-4">
                  Read the publisher’s announcement
                </a>
              </p>
            </section>
          ))}
        </div>
        <aside className="mt-14 rounded-xl bg-muted p-6">
          <h2 className="font-serif text-2xl">Save the story behind the phrase</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            The joke everyone used, the project you built, the photo with a story outside the frame:
            small details make a class year feel like yours. Keep them with the people who were
            there.
          </p>
          <Link
            to="/classes/new"
            className="mt-4 inline-block text-primary underline underline-offset-4"
          >
            Create a class yearbook →
          </Link>
        </aside>
      </PageShell>
    </main>
  );
}
