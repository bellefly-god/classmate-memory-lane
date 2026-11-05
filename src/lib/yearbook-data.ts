// Demo content for the OurYearbook prototype.
// Everyone, every photo and every story below is fictional sample material.
//
// Two date fields are deliberately kept apart:
//   eventDate  → when the moment actually happened (chapters + years sort by this)
//   createdAt  → when the memory was uploaded (the "Recently added" rail sorts by this)
//
// Photos live in R2 and are served through /media/*. The demo set is uploaded once
// under the `demo/` prefix, so both the marketing page and the seeded class book
// point at the same object keys.

export const photos = {
  classHero: "/media/demo/class-hero.jpg",
  bigsur: "/media/demo/bigsur-hero.jpg",
  graduation: "/media/demo/graduation.jpg",
  study: "/media/demo/study.jpg",
  picnic: "/media/demo/picnic.jpg",
  campfire: "/media/demo/campfire.jpg",
  roadtrip: "/media/demo/roadtrip.jpg",
  school: "/media/demo/school.jpg",
};

const { classHero, bigsur, graduation, study, picnic, campfire, roadtrip, school } = photos;

export type Member = {
  id: string;
  name: string;
  tone: number;
  headline: string;
  bio: string;
  city: string;
  joinedAt: string;
  showInDirectory: boolean;
  quote?: string;
  /** OAuth profile picture (Google/X). Null for password accounts. */
  avatar?: string | null;
};

export type Photo = { src: string; alt: string; people?: string[] };

export type Story = {
  id: string;
  authorId: string;
  sharedAt: string; // when this person wrote it — never the event date
  text: string;
  photos: Photo[];
};

export type Comment = { id: string; authorId: string; at: string; text: string };

export type Memory = {
  id: string;
  classId: string;
  title: string;
  eventDate: string;
  eventDateEnd?: string | undefined;
  createdAt: string;
  updatedAt?: string | undefined;
  createdBy: string;
  year: number;
  location?: string | undefined;
  cover: string;
  tags: string[];
  participantIds: string[];
  quote?: string | undefined;
  stories: Story[];
  comments: Comment[];
};

export type YearChapter = {
  year: number;
  title: string;
  blurb: string;
  note: string;
  photos: string[];
};

export type ClassSpace = {
  id: string;
  title: string;
  school: string;
  classOf: number;
  cover: string;
  privacy: "invite-only" | "classmates-only";
  inviteToken: string;
  createdBy: string;
  createdAt: string;
  chapters: YearChapter[];
  /** Fictional sample books. Readable by anyone, writable by nobody. */
  isSample?: boolean | undefined;
  /** ISO date after which the invite link stops working. */
  inviteExpiresAt?: string | undefined;
  /** Set when the owner killed the current link. */
  inviteRevokedAt?: string | undefined;
};

export type Account = {
  email: string;
  createdAt: string;
  emailVerified: boolean;
  sessionCount: number;
};

export type Membership = {
  id: string;
  classId: string;
  memberId: string;
  joinedAt: string;
  role: "owner" | "member";
};

export type FutureLetter = {
  id: string;
  classId: string;
  fromId: string;
  toId: string;
  /** Omitted by the API while a letter is still sealed. */
  body?: string | undefined;
  createdAt: string;
  openAt: string; // unlocks on this date
  tellRecipient: boolean;
  revokedAt?: string | undefined;
  readAt?: string | undefined;
};

export type NotificationPreference = {
  anniversaryEmails: boolean;
  letterEmails: boolean;
  frequency: "monthly" | "quarterly" | "yearly";
  showInDirectory: boolean;
};

export type StoreState = {
  version: number;
  signedIn: boolean;
  currentUserId: string;
  demoNow: string; // lets the prototype time-travel for letter unlocking
  members: Member[];
  classes: ClassSpace[];
  memberships: Membership[];
  memories: Memory[];
  letters: FutureLetter[];
  prefs: NotificationPreference;
  account: Account | null;
};

export const DEMO_CLASS_ID = "riverside-2023";

export const seedMembers: Member[] = [
  {
    id: "emma",
    name: "Emma Chen",
    tone: 1,
    headline: "Class of 2023 · Riverside High School",
    bio: "Took the photos nobody else thought to take. Now studying design two states away, still carrying a disposable camera.",
    city: "Portland, Oregon",
    joinedAt: "2026-01-12",
    showInDirectory: true,
    quote: "Some places stay in your heart forever.",
  },
  {
    id: "david",
    name: "David Kim",
    tone: 2,
    headline: "Class of 2023 · Riverside High School",
    bio: "Drove the car, picked the playlist, got everyone lost on purpose at least once.",
    city: "San Jose, California",
    joinedAt: "2026-01-12",
    showInDirectory: true,
  },
  {
    id: "sophia",
    name: "Sophia Lee",
    tone: 3,
    headline: "Class of 2023 · Riverside High School",
    bio: "Kept every ticket stub and every birthday card. The reason this yearbook exists at all.",
    city: "Chicago, Illinois",
    joinedAt: "2026-01-14",
    showInDirectory: true,
    quote: "Same people, different paths, still connected.",
  },
  {
    id: "alex",
    name: "Alex Rivera",
    tone: 4,
    headline: "Class of 2023 · Riverside High School",
    bio: "Signed up for the yearbook committee on a dare and never left. Currently the one adding photos at 1 a.m.",
    city: "Austin, Texas",
    joinedAt: "2026-01-12",
    showInDirectory: true,
  },
  {
    id: "maya",
    name: "Maya Patel",
    tone: 5,
    headline: "Class of 2023 · Riverside High School",
    bio: "Brought flashcards, snacks and unreasonable optimism to every study night.",
    city: "New York, New York",
    joinedAt: "2026-02-03",
    showInDirectory: true,
  },
  {
    id: "noah",
    name: "Noah Williams",
    tone: 2,
    headline: "Class of 2023 · Riverside High School",
    bio: "Still has somebody else's graduation cap on a shelf. Will return it eventually.",
    city: "Seattle, Washington",
    joinedAt: "2026-02-08",
    showInDirectory: true,
  },
  {
    id: "liam",
    name: "Liam Brooks",
    tone: 1,
    headline: "Class of 2023 · Riverside High School",
    bio: "The one who suggested the road trip at 11 p.m. and meant it.",
    city: "Denver, Colorado",
    joinedAt: "2026-03-02",
    showInDirectory: true,
  },
  {
    id: "zoe",
    name: "Zoe Martin",
    tone: 3,
    headline: "Class of 2023 · Riverside High School",
    bio: "Says she has no memory for dates, then remembers exactly what everyone wore.",
    city: "Boston, Massachusetts",
    joinedAt: "2026-03-19",
    showInDirectory: true,
  },
];

const classChapters: YearChapter[] = [
  {
    year: 2023,
    title: "Graduation & New Beginnings",
    blurb: "The end of one chapter, and the start of a thousand new stories.",
    note: "Same people, brighter futures",
    photos: [graduation, school],
  },
  {
    year: 2022,
    title: "Senior Year",
    blurb: "Classes, friendships, late-night study sessions, and so much more.",
    note: "Good times, hard work, great people",
    photos: [study, bigsur, roadtrip],
  },
  {
    year: 2021,
    title: "Getting Closer",
    blurb: "New experiences, new friendships, a year to remember.",
    note: "Where it all began",
    photos: [picnic, campfire],
  },
];

export const seedClasses: ClassSpace[] = [
  {
    id: DEMO_CLASS_ID,
    title: "The Days We Shared",
    school: "Riverside High School",
    classOf: 2023,
    cover: classHero,
    privacy: "invite-only",
    inviteToken: "riverside-2023-invite",
    createdBy: "sophia",
    createdAt: "2026-01-12",
    chapters: classChapters,
  },
];

export const seedMemberships: Membership[] = seedMembers.map((m, i) => ({
  id: `ms-${m.id}`,
  classId: DEMO_CLASS_ID,
  memberId: m.id,
  joinedAt: m.joinedAt,
  role: i === 2 ? "owner" : "member",
}));

export const seedMemories: Memory[] = [
  {
    id: "last-summer",
    classId: DEMO_CLASS_ID,
    title: "Our Last Summer Together",
    eventDate: "2022-08-10",
    eventDateEnd: "2022-08-15",
    createdAt: "2026-05-20",
    createdBy: "sophia",
    updatedAt: "2026-05-22",
    year: 2022,
    location: "Big Sur, California",
    cover: bigsur,
    tags: ["Trip", "Summer"],
    participantIds: ["emma", "david", "sophia", "alex", "maya", "noah"],
    quote: "Some places stay in your heart forever.",
    stories: [
      {
        id: "s1",
        authorId: "emma",
        sharedAt: "2022-09-01",
        text: "I always thought it would be just another trip, but looking back now, I realize it was the last time all of us were together. The sunsets, the slow drives, our endless conversations… everything still feels so real. I took this photo on the second night, when nobody wanted to go back to the cabin yet.",
        photos: [
          {
            src: bigsur,
            alt: "Friends watching the sunset over Big Sur",
            people: ["emma", "david", "sophia", "alex"],
          },
          { src: campfire, alt: "Campfire on the beach at dusk" },
        ],
      },
      {
        id: "s2",
        authorId: "david",
        sharedAt: "2022-09-03",
        text: "The road trip was full of small, unforgettable moments. From singing in the car to getting lost on random trails, we turned every day into an adventure. I still keep the paper map with the coffee stain in my glovebox.",
        photos: [{ src: roadtrip, alt: "Old car on the coastal highway" }],
      },
      {
        id: "s3",
        authorId: "sophia",
        sharedAt: "2026-05-20",
        text: "I just found these photos in an old folder and couldn't stop smiling. Remember this beach? We stayed there until the sky turned pink, and Maya kept saying we should photograph the light instead of ourselves. I'm so grateful we had this time together — and even more grateful we can still add to it four years later.",
        photos: [
          { src: campfire, alt: "Beach bonfire at dusk" },
          { src: bigsur, alt: "Coastline at golden hour" },
        ],
      },
    ],
    comments: [
      {
        id: "c1",
        authorId: "alex",
        at: "2026-05-21",
        text: "I still have sand in that backpack. No regrets.",
      },
      {
        id: "c2",
        authorId: "maya",
        at: "2026-05-22",
        text: "Can we please do this again for our five-year reunion?",
      },
    ],
  },
  {
    id: "caps-in-the-air",
    classId: DEMO_CLASS_ID,
    title: "Caps in the Air",
    eventDate: "2023-06-09",
    createdAt: "2026-04-02",
    createdBy: "sophia",
    year: 2023,
    location: "Riverside Stadium",
    cover: graduation,
    tags: ["Graduation"],
    participantIds: ["noah", "zoe", "liam", "emma", "sophia", "alex"],
    quote: "Nobody found their own cap afterwards.",
    stories: [
      {
        id: "g1",
        authorId: "noah",
        sharedAt: "2023-06-12",
        text: "Nobody found their own cap afterwards. I ended up with Zoe's, and I still have it on a shelf in Seattle. She says she doesn't want it back, which I choose to read as a gift.",
        photos: [{ src: graduation, alt: "Graduates throwing their caps" }],
      },
      {
        id: "g2",
        authorId: "sophia",
        sharedAt: "2026-04-02",
        text: "What I remember most isn't the ceremony. It's the ten minutes before, when we were all standing in the hallway in our gowns, pretending we weren't nervous, and someone started laughing at absolutely nothing.",
        photos: [{ src: school, alt: "The school building on graduation morning" }],
      },
    ],
    comments: [
      {
        id: "gc1",
        authorId: "zoe",
        at: "2026-04-03",
        text: "Noah, that cap is legally yours now. Keep it.",
      },
    ],
  },
  {
    id: "homecoming-bonfire",
    classId: DEMO_CLASS_ID,
    title: "Homecoming Bonfire",
    eventDate: "2022-10-14",
    createdAt: "2026-03-28",
    createdBy: "alex",
    year: 2022,
    location: "Riverside Field",
    cover: campfire,
    tags: ["School", "Celebration"],
    participantIds: ["alex", "zoe", "liam", "david"],
    stories: [
      {
        id: "h1",
        authorId: "zoe",
        sharedAt: "2022-10-16",
        text: "It was freezing and the bonfire was mostly smoke, and we stayed for three hours anyway. Somebody's sweater smelled like it for a week.",
        photos: [{ src: campfire, alt: "Bonfire at the homecoming rally" }],
      },
      {
        id: "h2",
        authorId: "alex",
        sharedAt: "2026-03-28",
        text: "Four years later I found this photo and realized the whole senior class is in the background, out of focus. You can hear the noise of it if you look long enough.",
        photos: [{ src: campfire, alt: "Warm light from the bonfire" }],
      },
    ],
    comments: [],
  },
  {
    id: "library-nights",
    classId: DEMO_CLASS_ID,
    title: "Library Nights Before Finals",
    eventDate: "2022-12-05",
    createdAt: "2026-03-14",
    createdBy: "maya",
    year: 2022,
    location: "Riverside Library",
    cover: study,
    tags: ["School"],
    participantIds: ["maya", "liam", "sophia"],
    quote: "Corner table, every night, two weeks straight.",
    stories: [
      {
        id: "l1",
        authorId: "maya",
        sharedAt: "2026-03-14",
        text: "We claimed the corner table every night for two weeks. Liam brought snacks, I brought flashcards, and Sophia brought a thermos of tea nobody asked for but everybody drank.",
        photos: [{ src: study, alt: "Students studying together at the library" }],
      },
    ],
    comments: [
      {
        id: "lc1",
        authorId: "liam",
        at: "2026-03-15",
        text: "The snacks were the whole reason we passed.",
      },
    ],
  },
  {
    id: "first-day-senior-year",
    classId: DEMO_CLASS_ID,
    title: "First Day, Last First Day",
    eventDate: "2022-09-06",
    createdAt: "2026-02-18",
    createdBy: "emma",
    year: 2022,
    location: "Riverside High School",
    cover: school,
    tags: ["School"],
    participantIds: ["emma", "david", "maya", "noah"],
    stories: [
      {
        id: "f1",
        authorId: "emma",
        sharedAt: "2022-09-07",
        text: "We took the same photo on the front steps that we took freshman year. Same steps, same order, four inches taller.",
        photos: [{ src: school, alt: "The front steps of Riverside High School" }],
      },
    ],
    comments: [],
  },
  {
    id: "road-trip-nowhere",
    classId: DEMO_CLASS_ID,
    title: "Road Trip to Nowhere",
    eventDate: "2021-11-20",
    createdAt: "2026-02-06",
    createdBy: "liam",
    year: 2021,
    location: "Highway 1",
    cover: roadtrip,
    tags: ["Trip", "Friends"],
    participantIds: ["liam", "david", "zoe"],
    stories: [
      {
        id: "r1",
        authorId: "liam",
        sharedAt: "2021-11-21",
        text: "No destination, no plan, one tank of gas. We turned around when the sign said the next town was 60 miles away.",
        photos: [{ src: roadtrip, alt: "Car on the coastal highway" }],
      },
      {
        id: "r2",
        authorId: "zoe",
        sharedAt: "2026-02-06",
        text: "This is the memory that made me join the yearbook. I'd forgotten the whole day until Liam posted the photo.",
        photos: [],
      },
    ],
    comments: [],
  },
  {
    id: "first-picnic",
    classId: DEMO_CLASS_ID,
    title: "The First Picnic",
    eventDate: "2021-09-18",
    createdAt: "2026-02-01",
    createdBy: "zoe",
    year: 2021,
    location: "Fairmount Park",
    cover: picnic,
    tags: ["Friends"],
    participantIds: ["alex", "zoe", "david", "emma", "maya"],
    quote: "The day we stopped being classmates.",
    stories: [
      {
        id: "p1",
        authorId: "zoe",
        sharedAt: "2026-02-01",
        text: "This was the day we stopped being classmates and started being friends. Nobody organized it. Someone brought a blanket, someone else brought too many oranges, and it turned into a whole afternoon.",
        photos: [{ src: picnic, alt: "Friends picnicking in the park" }],
      },
    ],
    comments: [
      {
        id: "pc1",
        authorId: "alex",
        at: "2026-02-02",
        text: "Too many oranges is the correct amount of oranges.",
      },
    ],
  },
];

export const seedLetters: FutureLetter[] = [
  {
    id: "letter-1",
    classId: DEMO_CLASS_ID,
    fromId: "sophia",
    toId: "alex",
    body: "Alex — if you're reading this, it's 2026 and you finally opened the letter. I wanted to tell you that the yearbook you started on a dare is the only reason any of us still talk every week. Thank you for being the one who kept adding to it. — S.",
    createdAt: "2026-01-20",
    openAt: "2026-05-20",
    tellRecipient: true,
    readAt: "2026-05-21",
  },
  {
    id: "letter-2",
    classId: DEMO_CLASS_ID,
    fromId: "emma",
    toId: "alex",
    body: "By the time you read this we'll both be somewhere else entirely. I hope you still take photos of ordinary days. I hope you still call your mom on Sundays.",
    createdAt: "2026-06-09",
    openAt: "2029-06-09",
    tellRecipient: true,
  },
  {
    id: "letter-3",
    classId: DEMO_CLASS_ID,
    fromId: "david",
    toId: "alex",
    body: "Reminder for future Alex: the road trip was never about the destination. Open this when you need to be reminded that a bad plan with good people beats a good plan alone.",
    createdAt: "2026-08-10",
    openAt: "2030-08-10",
    tellRecipient: false,
  },
  {
    id: "letter-4",
    classId: DEMO_CLASS_ID,
    fromId: "alex",
    toId: "sophia",
    body: "Sophia — you're the reason this book exists. I'm writing this now so that in five years you can read it and know that everyone noticed.",
    createdAt: "2026-09-01",
    openAt: "2031-09-01",
    tellRecipient: true,
  },
];

export const seedPrefs: NotificationPreference = {
  anniversaryEmails: false,
  letterEmails: false,
  frequency: "yearly",
  showInDirectory: true,
};

export const seedState: StoreState = {
  version: 4,
  signedIn: false,
  currentUserId: "",
  demoNow: "2026-10-30",
  members: seedMembers,
  classes: seedClasses.map((c) => ({ ...c, isSample: true })),
  memberships: seedMemberships,
  memories: seedMemories,
  letters: [],
  prefs: seedPrefs,
  account: null,
};

export const allTags = Array.from(new Set(seedMemories.flatMap((m) => m.tags))).sort();
