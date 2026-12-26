import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { AdminFlag, AdminOverview, AdminPerson, AdminReport, ChatLine, ReportAction } from "./admin";
import { calcAge } from "./dating";
import { cleanPhotos, deleteProfile, UserError } from "./dating.server";

// Every function here is called only after the caller was confirmed as an admin.

function fail(context: string, error: unknown): never {
  console.error(`[admin] ${context}`, error);
  throw new UserError("Something went wrong on our side. Please try again.");
}

async function count(
  table: "reports" | "moderation_events" | "profiles",
  filter: (query: any) => any,
): Promise<number> {
  const { count: total, error } = await filter(
    supabaseAdmin.from(table).select("*", { count: "exact", head: true }),
  );
  if (error) fail(`count ${table}`, error);
  return total ?? 0;
}

export async function getOverview(): Promise<AdminOverview> {
  const [openReports, flagged, sampleProfiles] = await Promise.all([
    count("reports", (q) => q.eq("status", "open")),
    count("moderation_events", (q) => q.is("reviewed_at", null)),
    count("profiles", (q) => q.eq("is_sample", true)),
  ]);
  return { openReports, flagged, sampleProfiles };
}

type Snapshot = {
  display_name?: unknown;
  age?: unknown;
  city?: unknown;
  bio?: unknown;
  is_sample?: unknown;
} | null;

async function loadPeople(ids: string[]): Promise<Map<string, AdminPerson>> {
  const people = new Map<string, AdminPerson>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return people;
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(
      "user_id, display_name, birthdate, city, bio, photo_url, is_sample, suspended_at, suspended_reason",
    )
    .in("user_id", unique);
  if (error) fail("loadPeople", error);
  for (const row of data ?? []) {
    people.set(row.user_id, {
      user_id: row.user_id,
      display_name: row.display_name,
      age: calcAge(row.birthdate),
      city: row.city,
      bio: row.bio,
      photo_url: row.photo_url,
      is_sample: row.is_sample,
      suspended: row.suspended_at !== null,
      suspended_reason: row.suspended_reason,
      exists: true,
    });
  }
  return people;
}

function deletedPerson(userId: string, snapshot: Snapshot): AdminPerson {
  const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
  return {
    user_id: userId,
    display_name: text(snapshot?.display_name, "Deleted profile"),
    age: typeof snapshot?.age === "number" ? snapshot.age : null,
    city: text(snapshot?.city, ""),
    bio: text(snapshot?.bio, ""),
    photo_url: null,
    is_sample: snapshot?.is_sample === true,
    suspended: false,
    suspended_reason: null,
    exists: false,
  };
}

async function tally(table: "reports" | "moderation_events", column: string, ids: string[]) {
  const totals = new Map<string, number>();
  await Promise.all(
    [...new Set(ids)].map(async (id) => {
      totals.set(id, await count(table, (q) => q.eq(column, id)));
    }),
  );
  return totals;
}

function parseChat(value: unknown): ChatLine[] {
  if (!Array.isArray(value)) return [];
  const lines: ChatLine[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const from = record["from"];
    const body = record["body"];
    const at = record["at"];
    if ((from === "reporter" || from === "reported") && typeof body === "string" && typeof at === "string") {
      lines.push({ from, body, at });
    }
  }
  return lines;
}

export async function listReports(resolved: boolean): Promise<AdminReport[]> {
  let query = supabaseAdmin
    .from("reports")
    .select(
      "id, created_at, reason, details, status, resolution, resolved_at, reporter_id, reported_id, reported_snapshot, chat_snapshot",
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  query = resolved ? query.neq("status", "open") : query.eq("status", "open");
  const { data, error } = await query;
  if (error) fail("listReports", error);
  const rows = data ?? [];
  const reportedIds = rows.map((r) => r.reported_id);
  const [people, reportTotals, blockedTotals] = await Promise.all([
    loadPeople([...reportedIds, ...rows.map((r) => r.reporter_id)]),
    tally("reports", "reported_id", reportedIds),
    tally("moderation_events", "user_id", reportedIds),
  ]);
  return rows.map((row) => ({
    id: row.id,
    created_at: row.created_at,
    reason: row.reason,
    details: row.details,
    status: row.status as AdminReport["status"],
    resolution: row.resolution,
    resolved_at: row.resolved_at,
    reporter_name: people.get(row.reporter_id)?.display_name ?? "Deleted profile",
    reported:
      people.get(row.reported_id) ??
      deletedPerson(row.reported_id, row.reported_snapshot as Snapshot),
    reports_against: reportTotals.get(row.reported_id) ?? 1,
    blocked_items: blockedTotals.get(row.reported_id) ?? 0,
    chat: parseChat(row.chat_snapshot),
  }));
}

export async function listFlags(): Promise<AdminFlag[]> {
  const { data, error } = await supabaseAdmin
    .from("moderation_events")
    .select("id, created_at, kind, outcome, category, excerpt, user_id")
    .is("reviewed_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (error) fail("listFlags", error);
  const rows = data ?? [];
  const ids = rows.map((r) => r.user_id);
  const [people, totals] = await Promise.all([
    loadPeople(ids),
    tally("moderation_events", "user_id", ids),
  ]);
  return rows.map((row) => ({
    id: row.id,
    created_at: row.created_at,
    kind: row.kind as AdminFlag["kind"],
    outcome: row.outcome as AdminFlag["outcome"],
    category: row.category,
    excerpt: row.excerpt,
    person: people.get(row.user_id) ?? deletedPerson(row.user_id, null),
    blocked_items: totals.get(row.user_id) ?? 1,
  }));
}

export async function markFlagReviewed(flagId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("moderation_events")
    .update({ reviewed_at: new Date().toISOString() })
    .eq("id", flagId);
  if (error) fail("markFlagReviewed", error);
}

export async function suspendUser(userId: string, reason: string): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({ suspended_at: new Date().toISOString(), suspended_reason: reason })
    .eq("user_id", userId)
    .select("user_id");
  if (error) fail("suspendUser", error);
  if (!data || data.length === 0) throw new UserError("That profile no longer exists.");
}

export async function liftSuspension(userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({ suspended_at: null, suspended_reason: null })
    .eq("user_id", userId);
  if (error) fail("liftSuspension", error);
}

async function removePhoto(userId: string): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .update({ photo_url: null })
    .eq("user_id", userId)
    .select("user_id");
  if (error) fail("removePhoto", error);
  if (!data || data.length === 0) throw new UserError("That profile no longer exists.");
  await cleanPhotos(userId, null);
}

const RESOLUTIONS: Record<ReportAction, string> = {
  dismiss: "Dismissed: no action needed",
  remove_photo: "Photo removed",
  suspend: "Profile suspended",
};

export async function resolveReport(
  adminId: string,
  reportId: string,
  action: ReportAction,
  note: string,
): Promise<void> {
  const { data: report, error } = await supabaseAdmin
    .from("reports")
    .select("id, reported_id, reason")
    .eq("id", reportId)
    .maybeSingle();
  if (error) fail("resolveReport", error);
  if (!report) throw new UserError("That report no longer exists.");

  if (action === "remove_photo") await removePhoto(report.reported_id);
  if (action === "suspend") {
    await suspendUser(
      report.reported_id,
      note || "Your profile was reported and found to break the community guidelines.",
    );
  }

  const resolution = note ? `${RESOLUTIONS[action]}. ${note}` : RESOLUTIONS[action];
  const { error: updateError } = await supabaseAdmin
    .from("reports")
    .update({
      status: action === "dismiss" ? "dismissed" : "actioned",
      resolution,
      resolved_at: new Date().toISOString(),
      resolved_by: adminId,
    })
    .eq("id", reportId);
  if (updateError) fail("resolveReport update", updateError);
}

/** Deletes every sample profile with its photo, likes, matches and messages. */
export async function removeSampleProfiles(): Promise<{ removed: number }> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .eq("is_sample", true);
  if (error) fail("removeSampleProfiles", error);
  const ids = (data ?? []).map((row) => row.user_id);
  for (const id of ids) await deleteProfile(id);
  return { removed: ids.length };
}
