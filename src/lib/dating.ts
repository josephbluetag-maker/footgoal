import { z } from "zod";

export const APP_NAME = "Kindred";

export const GENDERS = [
  { value: "woman", label: "Woman", plural: "Women" },
  { value: "man", label: "Man", plural: "Men" },
  { value: "nonbinary", label: "Non-binary", plural: "Non-binary people" },
] as const;
export type Gender = (typeof GENDERS)[number]["value"];
const GENDER_VALUES = ["woman", "man", "nonbinary"] as const;

export const LOOKING_FOR = [
  { value: "long_term", label: "A long-term relationship" },
  { value: "short_term", label: "Dating, nothing serious yet" },
  { value: "friends", label: "New friends first" },
  { value: "unsure", label: "Still figuring it out" },
] as const;
export type LookingFor = (typeof LOOKING_FOR)[number]["value"];
const LOOKING_FOR_VALUES = ["long_term", "short_term", "friends", "unsure"] as const;

export const INTEREST_OPTIONS = [
  "Art",
  "Baking",
  "Board games",
  "Books",
  "Coffee",
  "Cooking",
  "Cycling",
  "Dancing",
  "Design",
  "Dogs",
  "Cats",
  "Fashion",
  "Film",
  "Fitness",
  "Football",
  "Gaming",
  "Gardening",
  "Hiking",
  "Live music",
  "Photography",
  "Podcasts",
  "Running",
  "Tech",
  "Travel",
  "Volunteering",
  "Yoga",
] as const;

export const REPORT_REASONS = [
  { value: "inappropriate_content", label: "Explicit or inappropriate content" },
  { value: "harassment", label: "Harassment or rude behaviour" },
  { value: "fake_profile", label: "Fake profile or scam" },
  { value: "underage", label: "Seems to be under 18" },
  { value: "spam", label: "Spam or advertising" },
  { value: "other", label: "Something else" },
] as const;
const REPORT_VALUES = [
  "inappropriate_content",
  "harassment",
  "fake_profile",
  "underage",
  "spam",
  "other",
] as const;

export const MIN_AGE = 18;
export const MAX_AGE = 99;
export const MAX_INTERESTS = 8;
export const MAX_BIO = 500;
export const MAX_MESSAGE = 1000;

/** Whole years between a YYYY-MM-DD birthdate and today. Returns null for an invalid date. */
export function calcAge(birthdate: string, today: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

/** Only adults (18 or older) may have a profile. */
export function isAdult(birthdate: string, today: Date = new Date()): boolean {
  const age = calcAge(birthdate, today);
  return age !== null && age >= MIN_AGE && age <= 100;
}

/** Two people can be shown to each other only when each is a gender the other wants to meet. */
export function gendersCompatible(
  a: { gender: string; interested_in: readonly string[] },
  b: { gender: string; interested_in: readonly string[] },
): boolean {
  return a.interested_in.includes(b.gender) && b.interested_in.includes(a.gender);
}

export const profileInputSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(2, "Your name needs at least 2 characters")
      .max(40, "Keep your name under 40 characters"),
    birthdate: z
      .string()
      .refine((v) => calcAge(v) !== null, "Enter your date of birth")
      .refine((v) => calcAge(v) === null || isAdult(v), "You must be 18 or older to use Kindred"),
    gender: z.enum(GENDER_VALUES, { message: "Choose how you identify" }),
    interested_in: z
      .array(z.enum(GENDER_VALUES))
      .min(1, "Choose who you would like to meet")
      .max(3),
    looking_for: z.enum(LOOKING_FOR_VALUES),
    city: z
      .string()
      .trim()
      .min(2, "Tell people where you are based")
      .max(60, "Keep your city under 60 characters"),
    bio: z.string().trim().max(MAX_BIO, `Keep your bio under ${MAX_BIO} characters`),
    interests: z
      .array(z.string().trim().min(1).max(30))
      .max(MAX_INTERESTS, `Pick up to ${MAX_INTERESTS} interests`),
    photo_url: z.string().min(1, "Add a photo of yourself").max(300),
    age_min: z.number().int().min(MIN_AGE).max(MAX_AGE),
    age_max: z.number().int().min(MIN_AGE).max(MAX_AGE),
    paused: z.boolean(),
  })
  .refine((v) => v.age_max >= v.age_min, {
    message: "The age range is the wrong way round",
    path: ["age_max"],
  });
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const reportInputSchema = z.object({
  userId: z.string().uuid(),
  reason: z.enum(REPORT_VALUES),
  details: z.string().trim().max(1000),
});

export const messageInputSchema = z.object({
  matchId: z.string().uuid(),
  body: z.string().trim().min(1).max(MAX_MESSAGE),
});

export type MyProfile = ProfileInput & {
  user_id: string;
  suspended: boolean;
  suspended_reason: string | null;
};

export type UploadPhotoResult = { ok: true; url: string } | { ok: false; message: string };
export type SendMessageResult =
  | { ok: true; message: ChatMessage }
  | { ok: false; message: string };

export type PublicProfile = {
  user_id: string;
  display_name: string;
  age: number;
  gender: string;
  looking_for: string;
  city: string;
  bio: string;
  interests: string[];
  photo_url: string | null;
  is_sample: boolean;
};

export type MatchSummary = {
  id: string;
  created_at: string;
  other: PublicProfile;
  last_message: { body: string; mine: boolean; created_at: string } | null;
  unread: boolean;
};

export type ChatMessage = { id: string; body: string; mine: boolean; created_at: string };

export type Conversation = { id: string; other: PublicProfile; messages: ChatMessage[] };

export function genderLabel(value: string): string {
  return GENDERS.find((g) => g.value === value)?.label ?? value;
}

export function lookingForLabel(value: string): string {
  return LOOKING_FOR.find((g) => g.value === value)?.label ?? "Still figuring it out";
}
