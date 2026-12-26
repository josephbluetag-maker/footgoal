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
});
