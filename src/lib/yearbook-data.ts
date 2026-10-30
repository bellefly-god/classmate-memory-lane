// Demo data for the OurYearbook prototype. All people, photos and stories are samples.
import classHero from "@/assets/class-hero.jpg";
import bigsur from "@/assets/bigsur-hero.jpg";
import graduation from "@/assets/graduation.jpg";
import study from "@/assets/study.jpg";
import picnic from "@/assets/picnic.jpg";
import campfire from "@/assets/campfire.jpg";
import roadtrip from "@/assets/roadtrip.jpg";
import school from "@/assets/school.jpg";

export type Member = { id: string; name: string; tone: number };

export const members: Member[] = [
  { id: "emma", name: "Emma Chen", tone: 1 },
  { id: "david", name: "David Kim", tone: 2 },
  { id: "sophia", name: "Sophia Lee", tone: 3 },
  { id: "alex", name: "Alex Rivera", tone: 4 },
  { id: "maya", name: "Maya Patel", tone: 5 },
  { id: "noah", name: "Noah Williams", tone: 2 },
  { id: "liam", name: "Liam Brooks", tone: 1 },
  { id: "zoe", name: "Zoe Martin", tone: 3 },
];

export const memberById = (id: string) => members.find((m) => m.id === id);

export type Photo = { src: string; alt: string; people?: string[] };
export type Story = {
  id: string;
  authorId: string;
  sharedAt: string; // when it was written (not the event date)
  text: string;
  photos: Photo[];
};
export type Comment = { id: string; authorId: string; at: string; text: string };

export type Memory = {
  id: string;
  title: string;
  eventDate: string; // when it happened
  eventDateLabel: string;
  createdAt: string; // when it was added
  year: number;
  location?: string;
  cover: string;
  tags: string[];
  participantIds: string[];
  participantCount: number;
  quote?: string;
  stories: Story[];
  comments: Comment[];
};

export type YearChapter = {
  year: number;
  title: string;
  blurb: string;
  photos: string[];
  note: string;
};

export type ClassBook = {
  id: string;
  title: string;
  school: string;
  classOf: number;
  memberCount: number;
  cover: string;
  chapters: YearChapter[];
};

export const classes: ClassBook[] = [
  {
    id: "riverside-2023",
    title: "The Days We Shared",
    school: "Riverside High School",
    classOf: 2023,
    memberCount: 28,
    cover: classHero,
    chapters: [
      {
        year: 2023,
        title: "Graduation & New Beginnings",
        blurb: "The end of one chapter, and the start of a thousand new stories.",
        photos: [graduation, school, campfire],
        note: "Same people, brighter futures",
      },
      {
        year: 2022,
        title: "Senior Year",
        blurb: "Classes, friendships, late-night study sessions, and so much more.",
        photos: [study, bigsur, roadtrip],
        note: "Good times, hard work, great people",
      },
      {
        year: 2021,
        title: "Getting Closer",
        blurb: "New experiences, new friendships, a year to remember.",
        photos: [picnic, school],
        note: "Where it all began",
      },
    ],
  },
];

export const classById = (id: string) => classes.find((c) => c.id === id);

export const memories: Memory[] = [
  {
    id: "last-summer",
    title: "Our Last Summer Together",
    eventDate: "2022-08-10",
    eventDateLabel: "Aug 10–15, 2022",
    createdAt: "2026-05-20",
    year: 2022,
    location: "Big Sur, California",
    cover: bigsur,
    tags: ["Trip", "Summer"],
    participantIds: ["emma", "david", "sophia", "alex", "maya", "noah"],
    participantCount: 18,
    quote: "Some places stay in your heart forever.",
    stories: [
      {
        id: "s1",
        authorId: "emma",
        sharedAt: "Sep 1, 2022",
        text: "I always thought it would be just another trip, but looking back now, I realize it was the last time all of us were together. The sunsets, the slow drives, our endless conversations… everything still feels so real.",
        photos: [
          { src: bigsur, alt: "Friends watching the sunset over Big Sur", people: ["emma", "david", "sophia", "alex"] },
          { src: campfire, alt: "Campfire on the beach at dusk" },
        ],
      },
      {
        id: "s2",
        authorId: "david",
        sharedAt: "Sep 3, 2022",
        text: "The road trip was full of small, unforgettable moments. From singing in the car to getting lost on random trails, we turned every day into an adventure.",
        photos: [{ src: roadtrip, alt: "Old car on the coastal highway" }],
      },
      {
        id: "s3",
        authorId: "sophia",
        sharedAt: "May 20, 2026",
        text: "I just found these photos and couldn't stop smiling. Remember this beach? We stayed there until the sky turned pink. I'm so grateful we had this time together.",
        photos: [
          { src: campfire, alt: "Beach bonfire" },
          { src: bigsur, alt: "Coastline at golden hour" },
        ],
      },
    ],
    comments: [
      { id: "c1", authorId: "alex", at: "May 21, 2026", text: "I still have sand in that backpack. No regrets." },
      { id: "c2", authorId: "maya", at: "May 22, 2026", text: "Can we please do this again for our 5-year reunion?" },
    ],
  },
  {
    id: "graduation-day",
    title: "Caps in the Air",
    eventDate: "2023-06-09",
    eventDateLabel: "Jun 9, 2023",
    createdAt: "2026-04-02",
    year: 2023,
    location: "Riverside Stadium",
    cover: graduation,
    tags: ["Graduation"],
    participantIds: ["noah", "zoe", "liam", "emma"],
    participantCount: 28,
    stories: [
      {
        id: "g1",
        authorId: "noah",
        sharedAt: "Jun 12, 2023",
        text: "Nobody found their own cap afterwards. I ended up with Zoe's, and I still have it.",
        photos: [{ src: graduation, alt: "Graduates throwing caps" }],
      },
    ],
    comments: [],
  },
  {
    id: "library-nights",
    title: "Library Nights Before Finals",
    eventDate: "2022-12-05",
    eventDateLabel: "Dec 5, 2022",
    createdAt: "2026-03-14",
    year: 2022,
    location: "Riverside Library",
    cover: study,
    tags: ["School"],
    participantIds: ["maya", "liam", "sophia"],
    participantCount: 4,
    stories: [
      {
        id: "l1",
        authorId: "maya",
        sharedAt: "Mar 14, 2026",
        text: "We claimed the corner table every night for two weeks. Liam brought snacks, I brought flashcards.",
        photos: [{ src: study, alt: "Students studying at the library" }],
      },
    ],
    comments: [],
  },
  {
    id: "first-picnic",
    title: "The First Picnic",
    eventDate: "2021-09-18",
    eventDateLabel: "Sep 18, 2021",
    createdAt: "2026-02-01",
    year: 2021,
    location: "Fairmount Park",
    cover: picnic,
    tags: ["Friends"],
    participantIds: ["alex", "zoe", "david", "emma"],
    participantCount: 6,
    stories: [
      {
        id: "p1",
        authorId: "zoe",
        sharedAt: "Feb 1, 2026",
        text: "This was the day we stopped being classmates and started being friends.",
        photos: [{ src: picnic, alt: "Friends picnicking in the park" }],
      },
    ],
    comments: [],
  },
];

export const memoryById = (id: string) => memories.find((m) => m.id === id);

export const recentlyAdded = () =>
  [...memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const memoriesInYear = (year: number) =>
  memories.filter((m) => m.year === year).sort((a, b) => a.eventDate.localeCompare(b.eventDate));

export const relatedMemories = (memory: Memory) =>
  memories
    .filter((m) => m.id !== memory.id)
    .sort((a, b) => Number(b.year === memory.year) - Number(a.year === memory.year))
    .slice(0, 3);
