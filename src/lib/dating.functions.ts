import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { messageInputSchema, profileInputSchema, reportInputSchema } from "./dating";
import * as dating from "./dating.server";

// Every function here reads the signed-in person from the session and only ever
// acts on their own profile, swipes, matches and messages.

export const getMyProfileFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => dating.getMyProfile(context.userId));

export const uploadPhotoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ base64: z.string().min(100).max(2_800_000) }).parse(d))
  .handler(async ({ data, context }) => dating.uploadPhoto(context.userId, data.base64));

export const saveProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => profileInputSchema.parse(d))
  .handler(async ({ data, context }) => dating.saveProfile(context.userId, data));

export const getDeckFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => dating.getDeck(context.userId));

export const swipeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ targetId: z.string().uuid(), liked: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => dating.swipe(context.userId, data.targetId, data.liked));

export const resetPassesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await dating.resetPasses(context.userId);
    return { ok: true };
  });

export const listMatchesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => dating.listMatches(context.userId));

export const getConversationFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ matchId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => dating.getConversation(context.userId, data.matchId));

export const sendMessageFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => messageInputSchema.parse(d))
  .handler(async ({ data, context }) =>
    dating.sendMessage(context.userId, data.matchId, data.body),
  );

export const unmatchFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ matchId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await dating.unmatch(context.userId, data.matchId);
    return { ok: true };
  });

export const blockUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await dating.blockUser(context.userId, data.userId);
    return { ok: true };
  });

export const reportUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reportInputSchema.parse(d))
  .handler(async ({ data, context }) => {
    await dating.reportUser(context.userId, data.userId, data.reason, data.details);
    return { ok: true };
  });

export const deleteProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await dating.deleteProfile(context.userId);
    return { ok: true };
  });
