import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEMO_CLASS_ID,
  seedState,
  type ClassSpace,
  type FutureLetter,
  type Member,
  type Membership,
  type Memory,
  type NotificationPreference,
  type StoreState,
} from "./yearbook-data";
import { monthOf, todayIso, yearOf } from "./format";

const STORAGE_KEY = "ouryearbook.state.v3";

/* ------------------------------------------------------------------ */
/* selectors                                                           */
/* ------------------------------------------------------------------ */

export const classById = (s: StoreState, id: string): ClassSpace | undefined =>
  s.classes.find((c) => c.id === id);

export const memberById = (s: StoreState, id: string): Member | undefined =>
  s.members.find((m) => m.id === id);

export const membershipsOfClass = (s: StoreState, classId: string): Membership[] =>
  s.memberships.filter((m) => m.classId === classId);

export const membersOfClass = (s: StoreState, classId: string): Member[] =>
  membershipsOfClass(s, classId)
    .map((ms) => memberById(s, ms.memberId))
    .filter((m): m is Member => Boolean(m));

export const classesOfMember = (s: StoreState, memberId: string): ClassSpace[] =>
  s.memberships
    .filter((m) => m.memberId === memberId)
    .map((m) => classById(s, m.classId))
    .filter((c): c is ClassSpace => Boolean(c));

export const memoriesOfClass = (s: StoreState, classId: string): Memory[] =>
  s.memories.filter((m) => m.classId === classId);

export const memoriesOfYear = (s: StoreState, classId: string, year: number): Memory[] =>
  memoriesOfClass(s, classId)
    .filter((m) => m.year === year)
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

export const yearsOfClass = (s: StoreState, classId: string): number[] => {
  const years = new Set<number>(memoriesOfClass(s, classId).map((m) => m.year));
  return [...years].sort((a, b) => b - a);
};

export const chaptersOfClass = (s: StoreState, classId: string): {
  year: number;
  title: string;
  blurb: string;
  note: string;
  photos: string[];
}[] => {
  const c = classById(s, classId);
  const years = yearsOfClass(s, classId);
  const base = c?.chapters ?? [];
  return years.map((year) => {
    const known = base.find((ch) => ch.year === year);
    const own = memoriesOfYear(s, classId, year);
    const photos = known?.photos ?? own.slice(0, 3).map((m) => m.cover);
    return {
      year,
      title: known?.title ?? `Class of ${year}`,
      blurb: known?.blurb ?? `${own.length} memories from this year.`,
      note: known?.note ?? "Add what you remember",
      photos,
    };
  });
};

export const recentlyAdded = (s: StoreState, classId: string, limit = 3): Memory[] =>
  [...memoriesOfClass(s, classId)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);

/** Memories whose event happened in the current month — the "anniversary" nudge. */
export const anniversaryMemories = (s: StoreState, classId: string): Memory[] => {
  const nowMonth = monthOf(s.demoNow);
  return memoriesOfClass(s, classId)
    .filter((m) => monthOf(m.eventDate) === nowMonth)
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
};

export const worthRevisiting = (s: StoreState, classId: string): Memory | undefined => {
  const anniversary = anniversaryMemories(s, classId);
  if (anniversary.length) return anniversary[0];
  const all = memoriesOfClass(s, classId).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  return all[0];
};

export const relatedMemories = (s: StoreState, memory: Memory, limit = 3): Memory[] =>
  memoriesOfClass(s, memory.classId)
    .filter((m) => m.id !== memory.id)
    .sort((a, b) => {
      const score = (m: Memory) =>
        (m.year === memory.year ? 2 : 0) +
        m.tags.filter((t) => memory.tags.includes(t)).length +
        m.participantIds.filter((p) => memory.participantIds.includes(p)).length / 10;
      return score(b) - score(a);
    })
    .slice(0, limit);

export const memoriesForMember = (s: StoreState, memberId: string): Memory[] =>
  s.memories
    .filter((m) => m.participantIds.includes(memberId) || m.stories.some((st) => st.authorId === memberId))
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));

export const storyCount = (m: Memory) => m.stories.length;
export const photoCount = (m: Memory) => m.stories.reduce((n, st) => n + st.photos.length, 0);
export const commentCount = (m: Memory) => m.comments.length;

export const isUnlocked = (letter: FutureLetter, now: string) =>
  letter.openAt.slice(0, 10) <= now.slice(0, 10);

export const inboxLetters = (s: StoreState, memberId: string) =>
  s.letters
    .filter((l) => l.toId === memberId && !l.revokedAt)
    .sort((a, b) => a.openAt.localeCompare(b.openAt));

export const sentLetters = (s: StoreState, memberId: string) =>
  s.letters
    .filter((l) => l.fromId === memberId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/* ------------------------------------------------------------------ */
/* actions                                                             */
/* ------------------------------------------------------------------ */

export type NewMemoryInput = {
  classId: string;
  title: string;
  eventDate: string;
  eventDateEnd?: string | undefined;
  location?: string | undefined;
  tags: string[];
  participantIds: string[];
  story?: string | undefined;
  photoSrcs?: string[] | undefined;
  quote?: string | undefined;
};

type Ctx = {
  state: StoreState;
  hydrated: boolean;
  me: Member;
  actions: {
    signIn: (email: string, name?: string) => void;
    signOut: () => void;
    addStory: (memoryId: string, text: string, photoSrcs: string[]) => void;
    addComment: (memoryId: string, text: string) => void;
    deleteComment: (memoryId: string, commentId: string) => void;
    createMemory: (input: NewMemoryInput) => string;
    updateMemory: (
      memoryId: string,
      patch: {
        title: string;
        eventDate: string;
        eventDateEnd?: string | undefined;
        location?: string | undefined;
        tags: string[];
        participantIds: string[];
      },
    ) => void;
    updateLetter: (
      id: string,
      patch: { body: string; openAt: string; tellRecipient: boolean },
    ) => void;
    createClass: (input: {
      school: string;
      classOf: number;
      name: string;
      title: string;
      privacy: ClassSpace["privacy"];
      cover: string;
    }) => { id: string; inviteToken: string };
    joinClass: (token: string) => string | undefined;
    updateProfile: (patch: Partial<Member>) => void;
    createLetter: (input: {
      classId: string;
      toId: string;
      body: string;
      openAt: string;
      tellRecipient: boolean;
    }) => string;
    revokeLetter: (id: string) => void;
    markLetterRead: (id: string) => void;
    updatePrefs: (patch: Partial<NotificationPreference>) => void;
    setDemoNow: (iso: string) => void;
    resetDemo: () => void;
  };
};

const StoreContext = createContext<Ctx | null>(null);

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(seedState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && parsed.version === seedState.version) {
          setState({ ...seedState, ...parsed });
        }
      }
    } catch {
      /* corrupted storage — fall back to the seed */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked — the prototype keeps working in memory */
    }
  }, [state, hydrated]);

  const patch = useCallback((fn: (s: StoreState) => StoreState) => setState((s) => fn(s)), []);

  const actions = useMemo<Ctx["actions"]>(
    () => ({
      signIn: (email, name) =>
        patch((s) => {
          const existing = s.members.find((m) => m.id === s.currentUserId);
          const label = name?.trim() || existing?.name || email.split("@")[0] || "Classmate";
          return {
            ...s,
            signedIn: true,
            members: s.members.map((m) =>
              m.id === s.currentUserId ? { ...m, name: label } : m,
            ),
          };
        }),
      signOut: () => patch((s) => ({ ...s, signedIn: false })),
      addStory: (memoryId, text, photoSrcs) =>
        patch((s) => ({
          ...s,
          memories: s.memories.map((m) =>
            m.id === memoryId
              ? {
                  ...m,
                  updatedAt: s.demoNow,
                  stories: [
                    ...m.stories,
                    {
                      id: uid("story"),
                      authorId: s.currentUserId,
                      sharedAt: s.demoNow,
                      text,
                      photos: photoSrcs.map((src) => ({
                        src,
                        alt: "Photo added with this story",
                      })),
                    },
                  ],
                }
              : m,
          ),
        })),
      addComment: (memoryId, text) =>
        patch((s) => ({
          ...s,
          memories: s.memories.map((m) =>
            m.id === memoryId
              ? {
                  ...m,
                  comments: [
                    ...m.comments,
                    { id: uid("comment"), authorId: s.currentUserId, at: s.demoNow, text },
                  ],
                }
              : m,
          ),
        })),
      deleteComment: (memoryId, commentId) =>
        patch((s) => ({
          ...s,
          memories: s.memories.map((m) =>
            m.id === memoryId
              ? { ...m, comments: m.comments.filter((c) => c.id !== commentId) }
              : m,
          ),
        })),
      createMemory: (input) => {
        const id = uid("memory");
        patch((s) => {
          const stories = input.story?.trim()
            ? [
                {
                  id: uid("story"),
                  authorId: s.currentUserId,
                  sharedAt: s.demoNow,
                  text: input.story.trim(),
                  photos: (input.photoSrcs ?? []).map((src) => ({
                    src,
                    alt: "Photo added with this memory",
                  })),
                },
              ]
            : [];
          const memory: Memory = {
            id,
            classId: input.classId,
            title: input.title,
            eventDate: input.eventDate,
            eventDateEnd: input.eventDateEnd || undefined,
            createdAt: s.demoNow,
            createdBy: s.currentUserId,
            year: yearOf(input.eventDate),
            location: input.location || undefined,
            cover: input.photoSrcs?.[0] ?? "",
            tags: input.tags,
            participantIds: input.participantIds,
            quote: input.quote,
            stories,
            comments: [],
          };
          return { ...s, memories: [...s.memories, memory] };
        });
        return id;
      },
      updateMemory: (memoryId, next) =>
        patch((s) => ({
          ...s,
          memories: s.memories.map((m) =>
            m.id === memoryId
              ? {
                  ...m,
                  ...next,
                  eventDateEnd: next.eventDateEnd || undefined,
                  location: next.location || undefined,
                  year: yearOf(next.eventDate),
                  updatedAt: s.demoNow,
                }
              : m,
          ),
        })),
      updateLetter: (id, next) =>
        patch((s) => ({
          ...s,
          letters: s.letters.map((l) =>
            l.id === id && l.fromId === s.currentUserId && !l.revokedAt
              ? { ...l, ...next }
              : l,
          ),
        })),
      createClass: (input) => {
        const id = uid("class");
        const inviteToken = uid("invite");
        patch((s) => {
          const space: ClassSpace = {
            id,
            title: input.title || `${input.school} · Class of ${input.classOf}`,
            school: input.school,
            classOf: input.classOf,
            cover: input.cover,
            privacy: input.privacy,
            inviteToken,
            createdBy: s.currentUserId,
            createdAt: todayIso(),
            chapters: [],
          };
          const membership: Membership = {
            id: uid("ms"),
            classId: id,
            memberId: s.currentUserId,
            joinedAt: todayIso(),
            role: "owner",
          };
          return {
            ...s,
            classes: [...s.classes, space],
            memberships: [...s.memberships, membership],
          };
        });
        return { id, inviteToken };
      },
      joinClass: (token) => {
        const norm = token.trim().split("/").filter(Boolean).pop() ?? "";
        const found = state.classes.find(
          (c) => c.inviteToken === norm || c.id === norm || norm.includes(c.id),
        );
        if (!found) return undefined;
        patch((s) => {
          if (s.memberships.some((m) => m.classId === found.id && m.memberId === s.currentUserId))
            return s;
          return {
            ...s,
            memberships: [
              ...s.memberships,
              {
                id: uid("ms"),
                classId: found.id,
                memberId: s.currentUserId,
                joinedAt: todayIso(),
                role: "member",
              },
            ],
          };
        });
        return found.id;
      },
      updateProfile: (patchMember) =>
        patch((s) => ({
          ...s,
          members: s.members.map((m) =>
            m.id === s.currentUserId ? { ...m, ...patchMember } : m,
          ),
          prefs:
            patchMember.showInDirectory === undefined
              ? s.prefs
              : { ...s.prefs, showInDirectory: patchMember.showInDirectory },
        })),
      createLetter: (input) => {
        const id = uid("letter");
        patch((s) => ({
          ...s,
          letters: [
            ...s.letters,
            {
              id,
              classId: input.classId,
              fromId: s.currentUserId,
              toId: input.toId,
              body: input.body,
              createdAt: s.demoNow,
              openAt: input.openAt,
              tellRecipient: input.tellRecipient,
            },
          ],
        }));
        return id;
      },
      revokeLetter: (id) =>
        patch((s) => ({
          ...s,
          letters: s.letters.map((l) =>
            l.id === id && l.fromId === s.currentUserId
              ? { ...l, revokedAt: s.demoNow }
              : l,
          ),
        })),
      markLetterRead: (id) =>
        patch((s) => ({
          ...s,
          letters: s.letters.map((l) =>
            l.id === id && l.toId === s.currentUserId ? { ...l, readAt: s.demoNow } : l,
          ),
        })),
      updatePrefs: (p) => patch((s) => ({ ...s, prefs: { ...s.prefs, ...p } })),
      setDemoNow: (iso) => patch((s) => ({ ...s, demoNow: iso })),
      resetDemo: () => {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* ignore */
        }
        setState(seedState);
      },
    }),
    [patch, state.classes],
  );

  const me = memberById(state, state.currentUserId) ?? state.members[0] ?? seedState.members[0]!;

  const value = useMemo<Ctx>(
    () => ({ state, hydrated, me, actions }),
    [state, hydrated, me, actions],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export { DEMO_CLASS_ID };
