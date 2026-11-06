import type { Bootstrap } from "@/lib/api-types";

/**
 * Absolute origin for canonical URLs, OG images, robots.txt and sitemap.xml.
 * Two other copies must be changed with it:
 *   - wrangler.jsonc            -> vars.PUBLIC_ORIGIN
 *   - src/server/email.ts       -> DEFAULT_ORIGIN
 */
export const SITE_URL = "https://ouryearbook.pagecleans.com";

export type SampleBook = {
  id: string;
  /** Short label for nav / footer links. */
  label: string;
  title: string;
  school: string;
  /** Compact school name for <title>, which Google truncates around ~60 chars. */
  shortSchool: string;
  classOf: number;
  /** Root-relative cover path, turned into an absolute OG image URL. */
  cover: string;
  coverWidth: number;
  coverHeight: number;
  description: string;
};

/**
 * The two fictional international books used for marketing. These are the ONLY
 * books whose pages may enter the search index — every real class book stays private
 * and noindex.
 *
 * Keep this list in sync with `classes.is_sample = 1` in D1 (see
 * scripts/publish-international-classes.sql). `indexableSample()` additionally
 * checks the live bootstrap, so a book that stops being a sample drops out.
 */
const LAKESIDE: SampleBook = {
  id: "class-545ea639",
  label: "Lakeside sample book",
  title: "The World in One Classroom",
  school: "Lakeside International School",
  shortSchool: "Lakeside",
  classOf: 2024,
  cover: "/media/demo/ls-graduation.jpg",
  coverWidth: 1536,
  coverHeight: 1024,
  description:
    "A fictional sample yearbook for Lakeside International School, Class of 2024. Browse classmates, photos and shared stories — no sign-in needed.",
};

const KINGSBRIDGE: SampleBook = {
  id: "class-d41ef556",
  label: "Kingsbridge sample book",
  title: "Ten Years On",
  school: "Kingsbridge International Academy",
  shortSchool: "Kingsbridge",
  classOf: 2014,
  cover: "/media/demo/kb-reunion10.jpg",
  coverWidth: 1448,
  coverHeight: 1086,
  description:
    "A fictional sample yearbook for Kingsbridge International Academy, Class of 2014. Reunions, photos and stories told by the classmates.",
};

export const SAMPLE_BOOKS: readonly SampleBook[] = [LAKESIDE, KINGSBRIDGE];

/** Default entry point for anonymous visitors and "browse the sample" links. */
export const PRIMARY_SAMPLE_ID = LAKESIDE.id;

export const sampleBookById = (id: string): SampleBook | undefined =>
  SAMPLE_BOOKS.find((book) => book.id === id);

export const sampleBookUrl = (book: SampleBook) => `${SITE_URL}/classes/${book.id}`;

/**
 * `head()` receives `matches` rather than the store. The root loader already
 * holds the D1 bootstrap, so read it from there — without importing server code
 * into the client bundle.
 */
function bootstrapFromMatches(matches: readonly unknown[]): Bootstrap | null {
  for (const match of matches) {
    const data = (match as { loaderData?: unknown } | undefined)?.loaderData;
    if (data && typeof data === "object" && Array.isArray((data as Bootstrap).classes)) {
      return data as Bootstrap;
    }
  }
  return null;
}

/**
 * Indexing is opt-in per book. The curated list is the fallback (a D1-less local
 * run still produces correct share cards), but an explicit `isSample: false`
 * from the live snapshot always wins so a private book can never slip in.
 */
export function indexableSample(classId: string, matches: readonly unknown[]): SampleBook | null {
  const book = sampleBookById(classId);
  if (!book) return null;
  const live = bootstrapFromMatches(matches)?.classes.find((c) => c.id === classId);
  return live && live.isSample === false ? null : book;
}

// Child pages require live public data; missing or private books never fall back to indexable metadata.
export function indexableSampleContent(classId: string, matches: readonly unknown[]) {
  const book = sampleBookById(classId);
  const data = bootstrapFromMatches(matches);
  const live = data?.classes.find((c) => c.id === classId);
  if (!book || live?.isSample !== true || !Array.isArray(data?.memories)) return null;
  return {
    book,
    memories: data.memories.filter((memory) => memory.classId === classId),
    chapters: live.chapters ?? [],
  };
}
