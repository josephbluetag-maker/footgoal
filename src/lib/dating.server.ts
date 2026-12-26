import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  calcAge,
  type SendMessageResult,
  type UploadPhotoResult,
  type ChatMessage,
  type Conversation,
  type MatchSummary,
  type MyProfile,
  type ProfileInput,
  type PublicProfile,
} from "./dating";
import { blockedNotice, photoCheckUnavailableNotice, SUSPENDED_NOTICE } from "./moderation";
import { checkMessage, checkPhoto } from "./moderation.server";

const BUCKET = "profile-photos";
const PHOTO_URL_PREFIX = "/api/photos/";
const MESSAGE_PAGE = 300;

/** An error whose message is safe to show to the person using the app. */
export class UserError extends Error {}

function fail(context: string, error: unknown): never {
  console.error(`[dating] ${context}`, error);
  throw new UserError("Something went wrong on our side. Please try again.");
}

type ProfileRow = {
  user_id: string;
  display_name: string;
  birthdate: string;
  gender: string;
  interested_in: string[];
  looking_for: string;
  city: string;
  bio: string;
  interests: string[];
  photo_url: string | null;
  age_min: number;
  age_max: number;
  paused: boolean;
  is_sample: boolean;
  suspended_at: string | null;
  suspended_reason: string | null;
};

export const PROFILE_COLUMNS =
  "user_id, display_name, birthdate, gender, interested_in, looking_for, city, bio, interests, photo_url, age_min, age_max, paused, is_sample, suspended_at, suspended_reason";

export function toPublic(row: ProfileRow): PublicProfile {
  return {
    user_id: row.user_id,
    display_name: row.display_name,
    age: calcAge(row.birthdate) ?? 18,
    gender: row.gender,
    looking_for: row.looking_for,
    city: row.city,
    bio: row.bio,
    interests: row.interests,
    photo_url: row.photo_url,
    is_sample: row.is_sample,
  };
}

function photoPathFromUrl(url: string | null): string | null {
  return url && url.startsWith(PHOTO_URL_PREFIX) ? url.slice(PHOTO_URL_PREFIX.length) : null;
}

export async function getMyProfile(userId: string): Promise<MyProfile | null> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) fail("getMyProfile", error);
  if (!data) return null;
  return {
    user_id: data.user_id,
    display_name: data.display_name,
    birthdate: data.birthdate,
    gender: data.gender as MyProfile["gender"],
    interested_in: data.interested_in as MyProfile["interested_in"],
    looking_for: data.looking_for as MyProfile["looking_for"],
    city: data.city,
    bio: data.bio,
    interests: data.interests,
    photo_url: data.photo_url ?? "",
    age_min: data.age_min,
    age_max: data.age_max,
    paused: data.paused,
    suspended: data.suspended_at !== null,
    suspended_reason: data.suspended_reason,
  };
}

/** The person must have a profile; with mustBeActive it must not be suspended either. */
async function requireProfile(userId: string, mustBeActive = false): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("user_id, suspended_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) fail("requireProfile", error);
  if (!data) throw new UserError("Finish your profile first.");
  if (mustBeActive && data.suspended_at !== null) throw new UserError(SUSPENDED_NOTICE);
}

async function logModeration(
  userId: string,
  kind: "photo" | "message",
  outcome: "blocked" | "unchecked",
  category: string,
  excerpt: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("moderation_events")
    .insert({ user_id: userId, kind, outcome, category, excerpt: excerpt.slice(0, 1000) });
  if (error) console.error("[dating] logModeration", error);
}

/** Removes every stored photo of this person except the one to keep. */
export async function cleanPhotos(userId: string, keepPath: string | null): Promise<void> {
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(userId, { limit: 100 });
  if (error || !data) return;
  const stale = data
    .map((file) => `${userId}/${file.name}`)
    .filter((path) => path !== keepPath);
  if (stale.length > 0) await supabaseAdmin.storage.from(BUCKET).remove(stale);
}

export function stripBase64DataUrl(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/^data:[^;,]+;base64,(.*)$/is);
  return (match?.[1] ?? trimmed).replace(/\s+/g, "");
}

export async function uploadPhoto(userId: string, rawBase64: string): Promise<UploadPhotoResult> {
  const base64 = stripBase64DataUrl(rawBase64);
  if (!base64 || base64.length < 100) {
    throw new UserError("That file does not look like a photo. Try another one.");
  }
  const bytes = Uint8Array.from(Buffer.from(base64, "base64"));
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) throw new UserError("That file does not look like a photo. Try another one.");
  if (bytes.length > 2 * 1024 * 1024) throw new UserError("That photo is too large. Try another one.");

  // Photos are checked before they are stored; a photo that cannot be checked is not accepted.
  const check = await checkPhoto(base64);
  if (check.status === "blocked") {
    await logModeration(userId, "photo", "blocked", check.category, "");
    return { ok: false, message: blockedNotice("photo", check.category) };
  }
  if (check.status === "unavailable") {
    return { ok: false, message: photoCheckUnavailableNotice(check.reason) };
  }

  if (!process.env["SUPABASE_URL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
    console.error("[dating] uploadPhoto unavailable: missing Supabase storage credentials");
    return {
      ok: false,
      message:
        "Photo storage is not configured in this environment, so your photo was not saved.",
    };
  }

  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  if (error) fail("uploadPhoto", error);
  return { ok: true, url: `${PHOTO_URL_PREFIX}${path}` };
}

export async function saveProfile(userId: string, input: ProfileInput): Promise<MyProfile> {
  const path = photoPathFromUrl(input.photo_url);
  if (!path || !path.startsWith(`${userId}/`)) {
    throw new UserError("Add a photo of yourself to continue.");
  }
  const { data: exists } = await supabaseAdmin.storage
    .from(BUCKET)
    .list(userId, { search: path.slice(userId.length + 1), limit: 1 });
  if (!exists || exists.length === 0) throw new UserError("Your photo did not upload. Try again.");

  const { error } = await supabaseAdmin.from("profiles").upsert(
    {
      user_id: userId,
      display_name: input.display_name,
      birthdate: input.birthdate,
      gender: input.gender,
      interested_in: input.interested_in,
      looking_for: input.looking_for,
      city: input.city,
      bio: input.bio,
      interests: input.interests,
      photo_url: input.photo_url,
      age_min: input.age_min,
      age_max: input.age_max,
      paused: input.paused,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    if (error.message.includes("18 or older")) {
      throw new UserError("You must be 18 or older to use Kindred.");
    }
    fail("saveProfile", error);
  }
  await cleanPhotos(userId, path);
  const saved = await getMyProfile(userId);
  if (!saved) fail("saveProfile", "profile missing after save");
  return saved;
}

export async function getDeck(userId: string): Promise<PublicProfile[]> {
  const { data, error } = await supabaseAdmin.rpc("discover_profiles", {
    p_user: userId,
    p_limit: 20,
  });
  if (error) fail("getDeck", error);
  return (data ?? []).map((row) => ({
    user_id: row.user_id,
    display_name: row.display_name,
    age: row.age,
    gender: row.gender,
    looking_for: row.looking_for,
    city: row.city,
    bio: row.bio,
    interests: row.interests,
    photo_url: row.photo_url,
    is_sample: row.is_sample,
  }));
}

export async function swipe(
  userId: string,
  targetId: string,
  liked: boolean,
): Promise<{ matchId: string | null }> {
  const { data, error } = await supabaseAdmin.rpc("record_swipe", {
    p_swiper: userId,
    p_target: targetId,
    p_liked: liked,
  });
  if (error) {
    if (error.message.includes("no longer available")) {
      throw new UserError("This profile is no longer available.");
    }
    if (error.message.includes("is suspended")) throw new UserError(SUSPENDED_NOTICE);
    if (error.message.includes("Complete your profile")) {
      throw new UserError("Finish your profile first.");
    }
    fail("swipe", error);
  }
  return { matchId: data ?? null };
}

export async function resetPasses(userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("swipes")
    .delete()
    .eq("swiper_id", userId)
    .eq("liked", false);
  if (error) fail("resetPasses", error);
}

type MatchRow = {
  id: string;
  user_a: string;
  user_b: string;
  created_at: string;
  last_message_at: string | null;
  a_read_at: string;
  b_read_at: string;
};

async function getMatchFor(userId: string, matchId: string): Promise<MatchRow> {
  const { data, error } = await supabaseAdmin
    .from("matches")
    .select("id, user_a, user_b, created_at, last_message_at, a_read_at, b_read_at")
    .eq("id", matchId)
    .maybeSingle();
  if (error) fail("getMatchFor", error);
  if (!data || (data.user_a !== userId && data.user_b !== userId)) {
    throw new UserError("This conversation is no longer available.");
  }
  return data;
}

export async function listMatches(userId: string): Promise<MatchSummary[]> {
  const { data: matches, error } = await supabaseAdmin
    .from("matches")
    .select("id, user_a, user_b, created_at, last_message_at, a_read_at, b_read_at")
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) fail("listMatches", error);
  if (!matches || matches.length === 0) return [];

  const otherIds = matches.map((m) => (m.user_a === userId ? m.user_b : m.user_a));
  const { data: profiles, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .in("user_id", otherIds);
  if (profileError) fail("listMatches profiles", profileError);
  const byId = new Map((profiles ?? []).map((p) => [p.user_id, p]));

  const withMessages = matches.filter((m) => m.last_message_at !== null);
  const lastMessages = new Map<string, { body: string; sender_id: string; created_at: string }>();
  await Promise.all(
    withMessages.map(async (m) => {
      const { data: last } = await supabaseAdmin
        .from("messages")
        .select("body, sender_id, created_at")
        .eq("match_id", m.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (last) lastMessages.set(m.id, last);
    }),
  );

  const summaries: MatchSummary[] = [];
  for (const m of matches) {
    const otherId = m.user_a === userId ? m.user_b : m.user_a;
    const other = byId.get(otherId);
    if (!other || other.suspended_at !== null) continue;
    const last = lastMessages.get(m.id);
    const readAt = m.user_a === userId ? m.a_read_at : m.b_read_at;
    const unread = last
      ? last.sender_id !== userId && new Date(last.created_at) > new Date(readAt)
      : new Date(m.created_at) > new Date(readAt);
    summaries.push({
      id: m.id,
      created_at: m.created_at,
      other: toPublic(other),
      last_message: last
        ? { body: last.body, mine: last.sender_id === userId, created_at: last.created_at }
        : null,
      unread,
    });
  }
  summaries.sort((x, y) => {
    const xt = x.last_message?.created_at ?? x.created_at;
    const yt = y.last_message?.created_at ?? y.created_at;
    return yt.localeCompare(xt);
  });
  return summaries;
}

export async function getConversation(userId: string, matchId: string): Promise<Conversation> {
  const match = await getMatchFor(userId, matchId);
  const otherId = match.user_a === userId ? match.user_b : match.user_a;

  const [{ data: other, error: otherError }, { data: rows, error: messageError }] =
    await Promise.all([
      supabaseAdmin.from("profiles").select(PROFILE_COLUMNS).eq("user_id", otherId).maybeSingle(),
      supabaseAdmin
        .from("messages")
        .select("id, body, sender_id, created_at")
        .eq("match_id", matchId)
        .order("created_at", { ascending: false })
        .limit(MESSAGE_PAGE),
    ]);
  if (otherError) fail("getConversation profile", otherError);
  if (messageError) fail("getConversation messages", messageError);
  if (!other || other.suspended_at !== null) {
    throw new UserError("This conversation is no longer available.");
  }

  const readColumn = match.user_a === userId ? { a_read_at: nowIso() } : { b_read_at: nowIso() };
  await supabaseAdmin.from("matches").update(readColumn).eq("id", matchId);

  const messages: ChatMessage[] = (rows ?? [])
    .map((row) => ({
      id: row.id,
      body: row.body,
      mine: row.sender_id === userId,
      created_at: row.created_at,
    }))
    .reverse();
  return { id: matchId, other: toPublic(other), messages };
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function sendMessage(
  userId: string,
  matchId: string,
  body: string,
): Promise<SendMessageResult> {
  await requireProfile(userId, true);
  const match = await getMatchFor(userId, matchId);

  // Messages are checked before delivery. If the check is unavailable the message
  // is still delivered and logged for an admin to look at.
  const check = await checkMessage(body);
  if (check.status === "blocked") {
    await logModeration(userId, "message", "blocked", check.category, body);
    return { ok: false, message: blockedNotice("message", check.category) };
  }
  if (check.status === "unavailable") {
    await logModeration(userId, "message", "unchecked", "check_unavailable", body);
  }

  const { data, error } = await supabaseAdmin
    .from("messages")
    .insert({ match_id: matchId, sender_id: userId, body })
    .select("id, body, created_at")
    .single();
  if (error || !data) fail("sendMessage", error);
  const readColumn =
    match.user_a === userId ? { a_read_at: data.created_at } : { b_read_at: data.created_at };
  await supabaseAdmin
    .from("matches")
    .update({ last_message_at: data.created_at, ...readColumn })
    .eq("id", matchId);
  return {
    ok: true,
    message: { id: data.id, body: data.body, mine: true, created_at: data.created_at },
  };
}

async function removeMatchBetween(userId: string, otherId: string): Promise<void> {
  const a = userId < otherId ? userId : otherId;
  const b = userId < otherId ? otherId : userId;
  const { error } = await supabaseAdmin.from("matches").delete().eq("user_a", a).eq("user_b", b);
  if (error) fail("removeMatchBetween", error);
}

export async function unmatch(userId: string, matchId: string): Promise<void> {
  const match = await getMatchFor(userId, matchId);
  const otherId = match.user_a === userId ? match.user_b : match.user_a;
  const { error } = await supabaseAdmin
    .from("swipes")
    .upsert(
      { swiper_id: userId, target_id: otherId, liked: false },
      { onConflict: "swiper_id,target_id" },
    );
  if (error) fail("unmatch", error);
  await removeMatchBetween(userId, otherId);
}

export async function blockUser(userId: string, otherId: string): Promise<void> {
  if (userId === otherId) throw new UserError("You cannot block yourself.");
  const { error } = await supabaseAdmin
    .from("blocks")
    .upsert({ blocker_id: userId, blocked_id: otherId }, { onConflict: "blocker_id,blocked_id" });
  if (error) fail("blockUser", error);
  await removeMatchBetween(userId, otherId);
}

export async function reportUser(
  userId: string,
  otherId: string,
  reason: string,
  details: string,
): Promise<void> {
  if (userId === otherId) throw new UserError("You cannot report yourself.");
  await requireProfile(userId);

  // Keep a copy of the profile and the chat as they were, because blocking removes the match.
  const { data: reported } = await supabaseAdmin
    .from("profiles")
    .select("display_name, birthdate, city, bio, photo_url, is_sample")
    .eq("user_id", otherId)
    .maybeSingle();
  const a = userId < otherId ? userId : otherId;
  const b = userId < otherId ? otherId : userId;
  const { data: match } = await supabaseAdmin
    .from("matches")
    .select("id")
    .eq("user_a", a)
    .eq("user_b", b)
    .maybeSingle();
  let chat: { from: "reporter" | "reported"; body: string; at: string }[] = [];
  if (match) {
    const { data: rows } = await supabaseAdmin
      .from("messages")
      .select("sender_id, body, created_at")
      .eq("match_id", match.id)
      .order("created_at", { ascending: false })
      .limit(100);
    chat = (rows ?? [])
      .map((row) => ({
        from: row.sender_id === userId ? ("reporter" as const) : ("reported" as const),
        body: row.body,
        at: row.created_at,
      }))
      .reverse();
  }

  const { error } = await supabaseAdmin.from("reports").insert({
    reporter_id: userId,
    reported_id: otherId,
    reason,
    details,
    reported_snapshot: reported
      ? {
          display_name: reported.display_name,
          age: calcAge(reported.birthdate),
          city: reported.city,
          bio: reported.bio,
          is_sample: reported.is_sample,
        }
      : null,
    chat_snapshot: chat,
  });
  if (error) fail("reportUser", error);
  await blockUser(userId, otherId);
}

export async function deleteProfile(userId: string): Promise<void> {
  const { data: matches } = await supabaseAdmin
    .from("matches")
    .select("id")
    .or(`user_a.eq.${userId},user_b.eq.${userId}`);
  const matchIds = (matches ?? []).map((m) => m.id);
  if (matchIds.length > 0) {
    const { error } = await supabaseAdmin.from("matches").delete().in("id", matchIds);
    if (error) fail("deleteProfile matches", error);
  }
  const steps = await Promise.all([
    supabaseAdmin.from("swipes").delete().eq("swiper_id", userId),
    supabaseAdmin.from("blocks").delete().eq("blocker_id", userId),
    supabaseAdmin.from("blocks").delete().eq("blocked_id", userId),
  ]);
  for (const step of steps) if (step.error) fail("deleteProfile cleanup", step.error);
  const { error } = await supabaseAdmin.from("profiles").delete().eq("user_id", userId);
  if (error) fail("deleteProfile", error);
  await cleanPhotos(userId, null);
}
