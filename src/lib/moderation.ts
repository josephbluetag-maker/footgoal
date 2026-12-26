/** Shared content rules: what the automatic checks block and what people are told. */

export const PHOTO_CATEGORIES = ["none", "nudity_or_sexual", "minor", "violence", "hate"] as const;
export const MESSAGE_CATEGORIES = [
  "none",
  "sexual",
  "harassment",
  "hate",
  "threat",
  "scam_or_spam",
  "minor_safety",
] as const;

export type ModerationKind = "photo" | "message";
export type ModerationCategory =
  | (typeof PHOTO_CATEGORIES)[number]
  | (typeof MESSAGE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<string, string> = {
  nudity_or_sexual: "Nudity or sexual content",
  minor: "Appears to show someone under 18",
  violence: "Violence or gore",
  hate: "Hateful content",
  sexual: "Sexual content",
  harassment: "Harassment or insults",
  threat: "Threats",
  scam_or_spam: "Scam, money request or advertising",
  minor_safety: "Content involving someone under 18",
  check_unavailable: "Could not be checked",
};

const REASONS: Record<string, string> = {
  nudity_or_sexual: "it shows nudity or sexual content",
  minor: "it appears to show someone under 18",
  violence: "it shows violence or gore",
  hate: "it shows hateful symbols or content",
  sexual: "it contains sexual content",
  harassment: "it reads as harassment or an insult",
  threat: "it contains a threat",
  scam_or_spam: "it asks for money or advertises something",
  minor_safety: "it involves someone under 18",
};

export type Verdict = { violation: boolean; category: string };

/** A check blocks content only when it names a real violation category. */
export function isBlocked(verdict: Verdict): boolean {
  return verdict.violation && verdict.category !== "none";
}

/** What the person is told when their photo or message is stopped. */
export function blockedNotice(kind: ModerationKind, category: string): string {
  const reason = REASONS[category] ?? "it breaks the community guidelines";
  return kind === "photo"
    ? `This photo was not added because ${reason}. Please choose a different photo.`
    : `Your message was not sent because ${reason}. Please rewrite it to keep Kindred friendly.`;
}

export type ModerationUnavailableReason =
  | "missing_key"
  | "invalid_key"
  | "rate_limited"
  | "timeout"
  | "upstream_error"
  | "invalid_response";

export const PHOTO_CHECK_UNAVAILABLE =
  "We could not check your photo just now, so it was not added. Please try again in a moment.";

const UNAVAILABLE_PHOTO_NOTICES: Record<ModerationUnavailableReason, string> = {
  missing_key:
    "Photo safety checking is not configured yet (missing GEMINI_API_KEY in Settings > Secrets), so this photo was not added.",
  invalid_key:
    "Photo safety checking could not authenticate (check GEMINI_API_KEY in Settings > Secrets), so this photo was not added.",
  rate_limited:
    "Photo safety checking reached its rate limit or quota, so this photo was not added. Please try again shortly.",
  timeout:
    "Photo safety checking timed out, so this photo was not added. Please try again with a smaller photo or in a moment.",
  upstream_error: PHOTO_CHECK_UNAVAILABLE,
  invalid_response:
    "Photo safety checking returned an unexpected response, so this photo was not added. Please try again.",
};

export function photoCheckUnavailableNotice(reason?: ModerationUnavailableReason): string {
  return reason ? UNAVAILABLE_PHOTO_NOTICES[reason] : PHOTO_CHECK_UNAVAILABLE;
}

export const SUSPENDED_NOTICE =
  "Your profile is suspended, so you cannot do this.";
