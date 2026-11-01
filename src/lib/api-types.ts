import type {
  Account,
  ClassSpace,
  Comment,
  FutureLetter,
  Member,
  Membership,
  Memory,
  NotificationPreference,
  Photo,
  Story,
  YearChapter,
} from "@/lib/yearbook-data";

export type Bootstrap = {
  signedIn: boolean;
  currentUserId: string;
  members: Member[];
  classes: ClassSpace[];
  memberships: Membership[];
  memories: Memory[];
  letters: FutureLetter[];
  prefs: NotificationPreference;
  account: Account | null;
};

export type MemoryInput = {
  classId: string;
  title: string;
  eventDate: string;
  eventDateEnd?: string | null;
  location?: string | null;
  tags: string[];
  participantIds: string[];
  story?: string | null;
  photos?: string[] | null;
  quote?: string | null;
};

export type MemoryPatch = {
  title: string;
  eventDate: string;
  eventDateEnd?: string | null;
  location?: string | null;
  tags: string[];
  participantIds: string[];
};

export type ClassInput = {
  school: string;
  classOf: number;
  name?: string | null;
  title: string;
  privacy: ClassSpace["privacy"];
  cover: string;
};

export type ProfilePatch = {
  name?: string;
  bio?: string;
  city?: string;
  showInDirectory?: boolean;
};

export type LetterInput = {
  classId: string;
  toId: string;
  body: string;
  openAt: string;
  tellRecipient: boolean;
};

export type PrefsPatch = Partial<NotificationPreference>;

export type ReportInput = {
  targetType: "story" | "comment" | "memory" | "member";
  targetId: string;
  reason: "harassment" | "private-info" | "not-class" | "spam" | "other";
  note?: string | null;
};

export type { YearChapter, Photo, Story, Comment, Account };
