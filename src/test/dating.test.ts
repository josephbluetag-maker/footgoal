import { describe, expect, it } from "vitest";

import { calcAge, gendersCompatible, isAdult, profileInputSchema } from "@/lib/dating";

const today = new Date(2026, 11, 25); // 25 Dec 2026

describe("age rule: only people 18 or older can have a profile", () => {
  it("counts whole years, not calendar years", () => {
    expect(calcAge("2000-12-25", today)).toBe(26);
    expect(calcAge("2000-12-26", today)).toBe(25);
  });

  it("accepts someone who turns 18 today and refuses someone who turns 18 tomorrow", () => {
    expect(isAdult("2008-12-25", today)).toBe(true);
    expect(isAdult("2008-12-26", today)).toBe(false);
  });

  it("refuses dates that do not exist", () => {
    expect(calcAge("1999-02-30", today)).toBeNull();
    expect(isAdult("not-a-date", today)).toBe(false);
  });

  it("refuses a profile for a 16-year-old", () => {
    const year = new Date().getFullYear() - 16;
    const result = profileInputSchema.safeParse({
      display_name: "Sam",
      birthdate: `${year}-01-01`,
      gender: "man",
      interested_in: ["woman"],
      looking_for: "unsure",
      city: "Lagos",
      bio: "",
      interests: [],
      photo_url: "/api/photos/x",
      age_min: 18,
      age_max: 40,
      paused: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("matching rule: both people must be open to each other's gender", () => {
  it("shows two people to each other only when the interest is mutual", () => {
    const woman = { gender: "woman", interested_in: ["man"] };
    const man = { gender: "man", interested_in: ["woman", "nonbinary"] };
    const otherMan = { gender: "man", interested_in: ["man"] };
    expect(gendersCompatible(woman, man)).toBe(true);
    expect(gendersCompatible(woman, otherMan)).toBe(false);
  });
});

describe("content rule: photos and messages that break the guidelines are stopped", () => {
  it("blocks only when the check names a violation", async () => {
    const { isBlocked } = await import("@/lib/moderation");
    expect(isBlocked({ violation: true, category: "sexual" })).toBe(true);
    expect(isBlocked({ violation: false, category: "none" })).toBe(false);
    expect(isBlocked({ violation: true, category: "none" })).toBe(false);
  });

  it("tells the person why their message or photo was stopped", async () => {
    const { blockedNotice } = await import("@/lib/moderation");
    expect(blockedNotice("message", "sexual")).toContain("not sent");
    expect(blockedNotice("message", "sexual")).toContain("sexual content");
    expect(blockedNotice("photo", "nudity_or_sexual")).toContain("not added");
  });

  it("explains specific reasons when photo checking is unavailable", async () => {
    const { photoCheckUnavailableNotice, PHOTO_CHECK_UNAVAILABLE } =
      await import("@/lib/moderation");
    expect(photoCheckUnavailableNotice("missing_key")).toContain("GEMINI_API_KEY");
    expect(photoCheckUnavailableNotice("invalid_key")).toContain("Settings > Secrets");
    expect(photoCheckUnavailableNotice("rate_limited")).toContain("rate limit");
    expect(photoCheckUnavailableNotice("timeout")).toContain("timed out");
    expect(photoCheckUnavailableNotice("upstream_error")).toBe(PHOTO_CHECK_UNAVAILABLE);
    expect(photoCheckUnavailableNotice()).toBe(PHOTO_CHECK_UNAVAILABLE);
  });

  it("parses plain and fenced JSON moderation verdicts and rejects invalid categories", async () => {
    const { parseVerdict } = await import("@/lib/moderation.server");
    const { PHOTO_CATEGORIES } = await import("@/lib/moderation");
    expect(parseVerdict('{"violation":false,"category":"none"}', PHOTO_CATEGORIES)).toEqual({
      violation: false,
      category: "none",
    });
    expect(
      parseVerdict('```json\n{"violation":true,"category":"nudity_or_sexual"}\n```', PHOTO_CATEGORIES),
    ).toEqual({ violation: true, category: "nudity_or_sexual" });
    expect(parseVerdict('{"violation":true,"category":"made_up"}', PHOTO_CATEGORIES)).toBeNull();
    expect(parseVerdict("not json", PHOTO_CATEGORIES)).toBeNull();
  });

  it("extracts text from output_text or model_output steps", async () => {
    const { extractOutputText } = await import("@/lib/moderation.server");
    expect(extractOutputText({ output_text: '{"violation":false,"category":"none"}' })).toBe(
      '{"violation":false,"category":"none"}',
    );
    expect(
      extractOutputText({
        steps: [
          { type: "thought", content: [{ type: "text", text: "thinking" }] },
          {
            type: "model_output",
            content: [{ type: "text", text: '{"violation":false,"category":"none"}' }],
          },
        ],
      }),
    ).toBe('{"violation":false,"category":"none"}');
  });

  it("classifies Gemini errors and safety refusals accurately", async () => {
    const { classifyModerationError, isSafetyBlockError } = await import("@/lib/moderation.server");
    expect(classifyModerationError(new Error("Missing GEMINI_API_KEY"))).toBe("missing_key");
    expect(classifyModerationError({ status: 403, message: "PERMISSION_DENIED" })).toBe(
      "invalid_key",
    );
    expect(classifyModerationError({ status: 429, message: "RESOURCE_EXHAUSTED" })).toBe(
      "rate_limited",
    );
    expect(classifyModerationError(new Error("request timed out"))).toBe("timeout");
    expect(classifyModerationError({ status: 503, message: "Unavailable" })).toBe("upstream_error");
    expect(isSafetyBlockError(new Error("blocked by IMAGE_SAFETY"))).toBe(true);
    expect(isSafetyBlockError(new Error("network reset"))).toBe(false);
  });

  it("strips optional data-URI prefixes from uploaded base64 strings", async () => {
    const { stripBase64DataUrl } = await import("@/lib/dating.server");
    expect(stripBase64DataUrl("data:image/jpeg;base64,/9j/4AAQ\nSkZJRg==")).toBe(
      "/9j/4AAQSkZJRg==",
    );
    expect(stripBase64DataUrl("  /9j/4AAQ  ")).toBe("/9j/4AAQ");
  });

  it("fails closed with missing_key when GEMINI_API_KEY is unset", async () => {
    const previous = process.env["GEMINI_API_KEY"];
    const previousGoogle = process.env["GOOGLE_API_KEY"];
    const previousGenerative = process.env["GOOGLE_GENERATIVE_AI_API_KEY"];
    delete process.env["GEMINI_API_KEY"];
    delete process.env["GOOGLE_API_KEY"];
    delete process.env["GOOGLE_GENERATIVE_AI_API_KEY"];
    try {
      const { checkPhoto } = await import("@/lib/moderation.server");
      const result = await checkPhoto("AAAA");
      expect(result).toEqual({ status: "unavailable", reason: "missing_key" });
    } finally {
      if (previous !== undefined) process.env["GEMINI_API_KEY"] = previous;
      if (previousGoogle !== undefined) process.env["GOOGLE_API_KEY"] = previousGoogle;
      if (previousGenerative !== undefined)
        process.env["GOOGLE_GENERATIVE_AI_API_KEY"] = previousGenerative;
    }
  });
});
