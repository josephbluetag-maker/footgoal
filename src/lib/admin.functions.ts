import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { REPORT_ACTIONS } from "./admin";
import * as admin from "./admin.server";

type AuthContext = {
  userId: string;
  supabase: {
    rpc: (
      fn: "has_role",
      args: { _user_id: string; _role: "admin" },
    ) => PromiseLike<{ data: boolean | null; error: unknown }>;
  };
};

/** Asks the database, as the signed-in person, whether they are an admin. */
async function callerIsAdmin(context: AuthContext): Promise<boolean> {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) {
    console.error("[admin] role check failed", error);
    return false;
  }
  return data === true;
}

async function requireAdmin(context: AuthContext): Promise<void> {
  if (!(await callerIsAdmin(context))) throw new Error("Only admins can do this.");
}

export const isAdminFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => callerIsAdmin(context));

export const adminOverviewFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    return admin.getOverview();
  });

export const adminReportsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ resolved: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    return admin.listReports(data.resolved);
  });

export const adminFlagsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    return admin.listFlags();
  });

export const resolveReportFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reportId: z.string().uuid(),
        action: z.enum(REPORT_ACTIONS),
        note: z.string().trim().max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    await admin.resolveReport(context.userId, data.reportId, data.action, data.note);
    return { ok: true };
  });

export const reviewFlagFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ flagId: z.string().uuid(), suspendUserId: z.string().uuid().nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.suspendUserId) {
      await admin.suspendUser(
        data.suspendUserId,
        "Your photos or messages repeatedly broke the community guidelines.",
      );
    }
    await admin.markFlagReviewed(data.flagId);
    return { ok: true };
  });

export const liftSuspensionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    await admin.liftSuspension(data.userId);
    return { ok: true };
  });

export const removeSampleProfilesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    return admin.removeSampleProfiles();
  });
