import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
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
import type { Bootstrap, ReportInput } from "./api-types";
import { monthOf, todayIso } from "./format";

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

export const chaptersOfClass = (
  s: StoreState,
  classId: string,
): {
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
    .filter(
      (m) => m.participantIds.includes(memberId) || m.stories.some((st) => st.authorId === memberId),
    )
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
/* bootstrap → state                                                   */
/* ------------------------------------------------------------------ */

function toState(b: Bootstrap): StoreState {
  return {
    version: seedState.version,
    signedIn: b.signedIn,
    currentUserId: b.currentUserId,
    demoNow: todayIso(),
    members: b.members,
    classes: b.classes,
    memberships: b.memberships,
    memories: b.memories,
    letters: b.letters,
    prefs: b.prefs,
    account: b.account,
  };
}

/** Stand-in identity for a visitor who hasn't signed in. Never persisted. */
const GUEST: Member = {
  id: "",
  name: "Guest",
  tone: 1,
  headline: "Not signed in",
  bio: "",
  city: "",
  joinedAt: "",
  showInDirectory: false,
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

type MutationResult = { ok: true } | { ok: false; error: string };

/** Auth needs the server's exact wording ("wrong password", "rate limited"). */
export type AuthResult = { ok: true } | { ok: false; error: string };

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
  /** True once the server has answered at least once. */
  online: boolean;
  me: Member;
  actions: {
    signUp: (email: string, password: string, name?: string) => Promise<AuthResult>;
    signIn: (email: string, password: string) => Promise<AuthResult>;
    signOut: () => Promise<void>;
    signOutAll: () => Promise<void>;
    rotateInvite: (classId: string) => Promise<{ inviteToken: string; inviteExpiresAt: string } | null>;
    revokeInvite: (classId: string) => Promise<void>;
    report: (input: ReportInput) => Promise<boolean>;
    addStory: (memoryId: string, text: string, photoSrcs: string[]) => Promise<boolean>;
    updateStory: (storyId: string, text: string, photoSrcs: string[]) => Promise<boolean>;
    deleteStory: (storyId: string) => Promise<void>;
    addComment: (memoryId: string, text: string) => Promise<boolean>;
    deleteComment: (memoryId: string, commentId: string) => Promise<void>;
    createMemory: (input: NewMemoryInput) => Promise<string | null>;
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
    ) => Promise<void>;
    updateLetter: (
      id: string,
      patch: { body: string; openAt: string; tellRecipient: boolean },
    ) => Promise<void>;
    createClass: (input: {
      school: string;
      classOf: number;
      name: string;
      title: string;
      privacy: ClassSpace["privacy"];
      cover: string;
    }) => Promise<{ id: string; inviteToken: string } | null>;
    joinClass: (token: string) => Promise<string | undefined>;
    updateProfile: (patch: Partial<Member>) => void;
    createLetter: (input: {
      classId: string;
      toId: string;
      body: string;
      openAt: string;
      tellRecipient: boolean;
    }) => Promise<string | null>;
    revokeLetter: (id: string) => Promise<void>;
    markLetterRead: (id: string) => Promise<void>;
    updatePrefs: (patch: Partial<NotificationPreference>) => void;
    /** Pulls the latest snapshot from D1 — used after mutations and on reconnect. */
    refresh: () => Promise<void>;
  };
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({
  initial,
  children,
}: {
  initial?: Bootstrap | null | undefined;
  children: ReactNode;
}) {
  const [state, setState] = useState<StoreState>(() => (initial ? toState(initial) : seedState));
  const [hydrated, setHydrated] = useState(Boolean(initial));
  const [online, setOnline] = useState(Boolean(initial));
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { fetchBootstrap } = await import("@/lib/api");
      const next = await fetchBootstrap();
      if (!mounted.current) return;
      setState(toState(next));
      setOnline(true);
    } catch {
      if (mounted.current) setOnline(false);
    } finally {
      if (mounted.current) setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (initial) return;
    void refresh();
  }, [initial, refresh]);

  /** Runs a server mutation, then reconciles with the database snapshot. */
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, options?: { quiet?: boolean }): Promise<T | null> => {
      try {
        const result = await fn();
        await refresh();
        const failure = result as unknown as MutationResult | null;
        if (failure && typeof failure === "object" && "ok" in failure && failure.ok === false) {
          if (!options?.quiet) toast.error(failure.error);
          return null;
        }
        return result;
      } catch (error) {
        if (!options?.quiet) toast.error(message(error));
        return null;
      }
    },
    [refresh],
  );

  const profileTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const actions = useMemo<Ctx["actions"]>(() => {
    const flushProfile = (patch: Record<string, unknown>) => {
      if (profileTimer.current) clearTimeout(profileTimer.current);
      profileTimer.current = setTimeout(() => {
        void run(async () => {
          const { updateProfileFn } = await import("@/lib/api");
          return updateProfileFn({ data: patch });
        });
      }, 550);
    };

    const flushPrefs = (patch: Partial<NotificationPreference>) => {
      if (prefsTimer.current) clearTimeout(prefsTimer.current);
      prefsTimer.current = setTimeout(() => {
        void run(async () => {
          const { updatePrefsFn } = await import("@/lib/api");
          return updatePrefsFn({ data: patch });
        });
      }, 400);
    };

    return {
      refresh,

      signUp: async (email, password, name) => {
        try {
          const { signUpFn } = await import("@/lib/api");
          const result = await signUpFn({
            data: name ? { email, password, name } : { email, password },
          });
          if (!result.ok) return { ok: false as const, error: result.error };
          await refresh();
          return { ok: true as const };
        } catch {
          return { ok: false as const, error: "Could not reach the server. Please try again." };
        }
      },

      signIn: async (email, password) => {
        try {
          const { signInFn } = await import("@/lib/api");
          const result = await signInFn({ data: { email, password } });
          if (!result.ok) return { ok: false as const, error: result.error };
          await refresh();
          return { ok: true as const };
        } catch {
          return { ok: false as const, error: "Could not reach the server. Please try again." };
        }
      },

      signOut: async () => {
        await run(async () => {
          const { signOutFn } = await import("@/lib/api");
          return signOutFn();
        });
      },

      signOutAll: async () => {
        await run(async () => {
          const { signOutAllFn } = await import("@/lib/api");
          return signOutAllFn();
        });
      },

      rotateInvite: async (classId) => {
        const result = await run(async () => {
          const { rotateInviteFn } = await import("@/lib/api");
          return rotateInviteFn({ data: { classId } });
        });
        return result && "inviteToken" in result
          ? { inviteToken: result.inviteToken, inviteExpiresAt: result.inviteExpiresAt }
          : null;
      },

      revokeInvite: async (classId) => {
        await run(async () => {
          const { revokeInviteFn } = await import("@/lib/api");
          return revokeInviteFn({ data: { classId } });
        });
      },

      report: async (input) => {
        const result = await run(async () => {
          const { reportFn } = await import("@/lib/api");
          return reportFn({ data: input });
        });
        return Boolean(result);
      },

      addStory: async (memoryId, text, photoSrcs) => {
        const result = await run(async () => {
          const { addStoryFn } = await import("@/lib/api");
          return addStoryFn({ data: { memoryId, text, photos: photoSrcs } });
        });
        return Boolean(result);
      },

      updateStory: async (storyId, text, photoSrcs) => {
        const result = await run(async () => {
          const { updateStoryFn } = await import("@/lib/api");
          return updateStoryFn({ data: { storyId, text, photos: photoSrcs } });
        });
        return Boolean(result);
      },

      deleteStory: async (storyId) => {
        await run(async () => {
          const { deleteStoryFn } = await import("@/lib/api");
          return deleteStoryFn({ data: { storyId } });
        });
      },

      addComment: async (memoryId, text) => {
        const result = await run(async () => {
          const { addCommentFn } = await import("@/lib/api");
          return addCommentFn({ data: { memoryId, text } });
        });
        return Boolean(result);
      },

      deleteComment: async (memoryId, commentId) => {
        await run(async () => {
          const { deleteCommentFn } = await import("@/lib/api");
          return deleteCommentFn({ data: { commentId } });
        });
      },

      createMemory: async (input) => {
        const result = await run(async () => {
          const { createMemoryFn } = await import("@/lib/api");
          return createMemoryFn({
            data: {
              classId: input.classId,
              title: input.title,
              eventDate: input.eventDate,
              eventDateEnd: input.eventDateEnd ?? null,
              location: input.location ?? null,
              tags: input.tags,
              participantIds: input.participantIds,
              story: input.story ?? null,
              photos: input.photoSrcs ?? null,
              quote: input.quote ?? null,
            },
          });
        });
        return result && "id" in result ? result.id : null;
      },

      updateMemory: async (memoryId, patch) => {
        await run(async () => {
          const { updateMemoryFn } = await import("@/lib/api");
          return updateMemoryFn({
            data: {
              memoryId,
              patch: {
                title: patch.title,
                eventDate: patch.eventDate,
                eventDateEnd: patch.eventDateEnd ?? null,
                location: patch.location ?? null,
                tags: patch.tags,
                participantIds: patch.participantIds,
              },
            },
          });
        });
      },

      updateLetter: async (id, patch) => {
        await run(async () => {
          const { updateLetterFn } = await import("@/lib/api");
          return updateLetterFn({ data: { id, ...patch } });
        });
      },

      createClass: async (input) => {
        const result = await run(async () => {
          const { createClassFn } = await import("@/lib/api");
          return createClassFn({
            data: {
              school: input.school,
              classOf: input.classOf,
              name: input.name || null,
              title: input.title,
              privacy: input.privacy,
              cover: input.cover,
            },
          });
        });
        return result && "id" in result ? { id: result.id, inviteToken: result.inviteToken } : null;
      },

      joinClass: async (token) => {
        const result = await run(async () => {
          const { joinClassFn } = await import("@/lib/api");
          return joinClassFn({ data: { token } });
        });
        return result && "id" in result ? result.id : undefined;
      },

      updateProfile: (patchMember) => {
        // Optimistic: the settings fields are controlled by this state.
        setState((s) => ({
          ...s,
          members: s.members.map((m) => (m.id === s.currentUserId ? { ...m, ...patchMember } : m)),
          prefs:
            patchMember.showInDirectory === undefined
              ? s.prefs
              : { ...s.prefs, showInDirectory: patchMember.showInDirectory },
        }));
        const payload: Record<string, unknown> = {};
        if (patchMember.name !== undefined) payload["name"] = patchMember.name;
        if (patchMember.bio !== undefined) payload["bio"] = patchMember.bio;
        if (patchMember.city !== undefined) payload["city"] = patchMember.city;
        if (patchMember.showInDirectory !== undefined)
          payload["showInDirectory"] = patchMember.showInDirectory;
        if (Object.keys(payload).length) flushProfile(payload);
      },

      createLetter: async (input) => {
        const result = await run(async () => {
          const { createLetterFn } = await import("@/lib/api");
          return createLetterFn({ data: input });
        });
        return result && "id" in result ? result.id : null;
      },

      revokeLetter: async (id) => {
        await run(async () => {
          const { revokeLetterFn } = await import("@/lib/api");
          return revokeLetterFn({ data: { id } });
        });
      },

      markLetterRead: async (id) => {
        await run(
          async () => {
            const { markLetterReadFn } = await import("@/lib/api");
            return markLetterReadFn({ data: { id } });
          },
          { quiet: true },
        );
      },

      updatePrefs: (patch) => {
        setState((s) => ({ ...s, prefs: { ...s.prefs, ...patch } }));
        flushPrefs(patch);
      },
    };
  }, [refresh, run]);

  const me =
    memberById(state, state.currentUserId) ??
    (state.signedIn
      ? { ...GUEST, id: state.currentUserId, name: "You", headline: "" }
      : GUEST);

  const value = useMemo<Ctx>(
    () => ({ state, hydrated, online, me, actions }),
    [state, hydrated, online, me, actions],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export { DEMO_CLASS_ID };
