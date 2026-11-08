import { createServerFn } from "@tanstack/react-start";
import type {
  Bootstrap,
  ClassInput,
  LetterInput,
  MemoryInput,
  MemoryPatch,
  PrefsPatch,
  ProfilePatch,
  ReportInput,
} from "@/lib/api-types";

export type Result = { ok: true } | { ok: false; error: string };

const fail = (error: unknown): Result => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong. Please try again.",
});

/* ------------------------------- read ------------------------------- */

export const fetchBootstrap = createServerFn({ method: "GET" }).handler(
  async (): Promise<Bootstrap> => {
    const { serverCtx } = await import("@/server/ctx");
    const { bootstrap } = await import("@/server/repo");
    const { viewer } = await serverCtx();
    return bootstrap(viewer.userId, viewer.signedIn);
  },
);

export const fetchLetterBody = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { writeCtx } = await import("@/server/ctx");
    const { openLetter } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      const letter = await openLetter(viewer.userId, data.id);
      return { ok: true as const, body: letter.body, openAt: letter.openAt };
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "Could not open this letter." };
    }
  });

/* ------------------------------ write ------------------------------- */

export const addStoryFn = createServerFn({ method: "POST" })
  .validator((data: { memoryId: string; text: string; photos: string[] }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { addStory } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await addStory(viewer.userId, data.memoryId, data.text, data.photos);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const updateStoryFn = createServerFn({ method: "POST" })
  .validator((data: { storyId: string; text: string; photos: string[] }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { updateStory } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await updateStory(viewer.userId, data.storyId, data.text, data.photos);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const deleteStoryFn = createServerFn({ method: "POST" })
  .validator((data: { storyId: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { deleteStory } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await deleteStory(viewer.userId, data.storyId);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const addCommentFn = createServerFn({ method: "POST" })
  .validator((data: { memoryId: string; text: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { addComment } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await addComment(viewer.userId, data.memoryId, data.text);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const deleteCommentFn = createServerFn({ method: "POST" })
  .validator((data: { commentId: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { deleteComment } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await deleteComment(viewer.userId, data.commentId);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const createMemoryFn = createServerFn({ method: "POST" })
  .validator((data: MemoryInput) => data)
  .handler(async ({ data }): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    const { writeCtx } = await import("@/server/ctx");
    const { createMemory } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      const id = await createMemory(viewer.userId, data);
      return { ok: true, id };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, id: "" } : result;
    }
  });

export const updateMemoryFn = createServerFn({ method: "POST" })
  .validator((data: { memoryId: string; patch: MemoryPatch }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { updateMemory } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await updateMemory(viewer.userId, data.memoryId, data.patch);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const createClassFn = createServerFn({ method: "POST" })
  .validator((data: ClassInput) => data)
  .handler(
    async ({ data }): Promise<{ ok: true; id: string; inviteToken: string } | { ok: false; error: string }> => {
      const { writeCtx } = await import("@/server/ctx");
      const { createClass } = await import("@/server/repo");
      try {
        const { viewer } = await writeCtx();
        const created = await createClass(viewer.userId, data);
        return { ok: true, ...created };
      } catch (error) {
        const result = fail(error);
        return result.ok ? { ok: true, id: "", inviteToken: "" } : result;
      }
    },
  );

export const previewInviteFn = createServerFn({ method: "GET" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }) => {
    const { invitePreview } = await import("@/server/repo");
    try {
      const preview = await invitePreview(data.token);
      return preview ? { ok: true as const, preview } : { ok: false as const };
    } catch {
      return { ok: false as const };
    }
  });

export const joinClassFn = createServerFn({ method: "POST" })
  .validator((data: { token: string }) => data)
  .handler(async ({ data }): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    const { writeCtx } = await import("@/server/ctx");
    const { joinClass } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      const id = await joinClass(viewer.userId, data.token);
      return { ok: true, id };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, id: "" } : result;
    }
  });

export const updateProfileFn = createServerFn({ method: "POST" })
  .validator((data: ProfilePatch) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { updateProfile } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await updateProfile(viewer.userId, data);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const createLetterFn = createServerFn({ method: "POST" })
  .validator((data: LetterInput) => data)
  .handler(async ({ data }): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    const { writeCtx } = await import("@/server/ctx");
    const { createLetter } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      const id = await createLetter(viewer.userId, data);
      return { ok: true, id };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, id: "" } : result;
    }
  });

export const updateLetterFn = createServerFn({ method: "POST" })
  .validator((data: { id: string; body: string; openAt: string; tellRecipient: boolean }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { updateLetter } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await updateLetter(viewer.userId, data.id, {
        body: data.body,
        openAt: data.openAt,
        tellRecipient: data.tellRecipient,
      });
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const revokeLetterFn = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { revokeLetter } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await revokeLetter(viewer.userId, data.id);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const markLetterReadFn = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { markLetterRead } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await markLetterRead(viewer.userId, data.id);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const updatePrefsFn = createServerFn({ method: "POST" })
  .validator((data: PrefsPatch) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { updatePrefs } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await updatePrefs(viewer.userId, data);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const uploadPhotoFn = createServerFn({ method: "POST" })
  .validator((data: { dataUrl: string }) => data)
  .handler(async ({ data }): Promise<{ ok: true; url: string } | { ok: false; error: string }> => {
    const { writeCtx } = await import("@/server/ctx");
    const { storePhoto, reserveUploadQuota } = await import("@/server/media");
    try {
      const { db, viewer } = await writeCtx();
      const { getBindings } = await import("@/server/env");
      const { MEDIA } = getBindings();
      const estimatedBytes = Math.floor((data.dataUrl.length * 3) / 4);
      await reserveUploadQuota(db, viewer.userId, estimatedBytes);
      const stored = await storePhoto(MEDIA, viewer.userId, data.dataUrl);
      const written = await MEDIA.head(stored.key);
      if (!written) throw new Error("The photo could not be stored. Please try again.");
      await db
        .prepare(
          "INSERT INTO photos (id, object_key, owner_id, content_type, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          stored.key,
          viewer.userId,
          stored.contentType,
          new Date().toISOString(),
        )
        .run();
      return { ok: true, url: stored.url };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, url: "" } : result;
    }
  });

export const signUpFn = createServerFn({ method: "POST" })
  .validator((data: { email: string; password: string; name?: string }) => data)
  .handler(async ({ data }): Promise<{ ok: true; userId: string } | { ok: false; error: string }> => {
    const { signUp } = await import("@/server/repo");
    try {
      const result = await signUp(data.email, data.password, data.name);
      return { ok: true, userId: result.userId };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, userId: "" } : result;
    }
  });

export const signInFn = createServerFn({ method: "POST" })
  .validator((data: { email: string; password: string }) => data)
  .handler(async ({ data }): Promise<{ ok: true; userId: string } | { ok: false; error: string }> => {
    const { signIn } = await import("@/server/repo");
    try {
      const result = await signIn(data.email, data.password);
      return { ok: true, userId: result.userId };
    } catch (error) {
      const result = fail(error);
      return result.ok ? { ok: true, userId: "" } : result;
    }
  });

export const signOutFn = createServerFn({ method: "POST" }).handler(async (): Promise<Result> => {
  const { endSession } = await import("@/server/auth");
  const { getBindings } = await import("@/server/env");
  try {
    await endSession(getBindings().DB);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
});

export const signOutAllFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { signOutEverywhere } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await signOutEverywhere(viewer.userId);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  },
);

export const requestPasswordResetFn = createServerFn({ method: "POST" })
  .validator((data: { email: string }) => data)
  .handler(
    async ({
      data,
    }): Promise<{ ok: true; sent: boolean; reason: "sent" | "queued" | "email-off" } | { ok: false; error: string }> => {
      const { requestPasswordReset } = await import("@/server/ops");
      try {
        const result = await requestPasswordReset(data.email);
        return { ok: true, ...result };
      } catch (error) {
        // `fail()` is typed as the wide `Result` union; construct the error
        // shape directly so this handler stays exhaustive.
        return {
          ok: false as const,
          error: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        };
      }
    },
  );

export const resetPasswordFn = createServerFn({ method: "POST" })
  .validator((data: { token: string; password: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { resetPassword } = await import("@/server/ops");
    try {
      await resetPassword(data.token, data.password);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const emailStatusFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ configured: boolean }> => {
    const { emailConfigured } = await import("@/server/email");
    try {
      return { configured: emailConfigured() };
    } catch {
      return { configured: false };
    }
  },
);

export const rotateInviteFn = createServerFn({ method: "POST" })
  .validator((data: { classId: string }) => data)
  .handler(
    async ({
      data,
    }): Promise<
      { ok: true; inviteToken: string; inviteExpiresAt: string } | { ok: false; error: string }
    > => {
      const { writeCtx } = await import("@/server/ctx");
      const { rotateInvite } = await import("@/server/repo");
      try {
        const { viewer } = await writeCtx();
        const next = await rotateInvite(viewer.userId, data.classId);
        return { ok: true, ...next };
      } catch (error) {
        const result = fail(error);
        return result.ok ? { ok: true, inviteToken: "", inviteExpiresAt: "" } : result;
      }
    },
  );

export const revokeInviteFn = createServerFn({ method: "POST" })
  .validator((data: { classId: string }) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { revokeInvite } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await revokeInvite(viewer.userId, data.classId);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const reportFn = createServerFn({ method: "POST" })
  .validator((data: ReportInput) => data)
  .handler(async ({ data }): Promise<Result> => {
    const { writeCtx } = await import("@/server/ctx");
    const { reportContent } = await import("@/server/repo");
    try {
      const { viewer } = await writeCtx();
      await reportContent(viewer.userId, data);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });
