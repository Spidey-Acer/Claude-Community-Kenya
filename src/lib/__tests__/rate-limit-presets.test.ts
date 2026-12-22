import { describe, expect, it } from "vitest";
import { RateLimits } from "../rate-limit";

// The Upstash prefix is built from max + window, so two presets with the same
// pair share one per-IP counter. Judges and the results page must not share
// the room's counter.
describe("dedicated rate-limit presets", () => {
  const pairOf = (preset: { maxRequests: number; windowInSeconds: number }) =>
    `${preset.maxRequests}-${preset.windowInSeconds}`;

  it("share no max-window pair with any other preset", () => {
    for (const name of ["JUDGE_ACCESS", "JUDGE_READ", "RESULTS_READ"] as const) {
      const others = Object.entries(RateLimits)
        .filter(([key]) => key !== name)
        .map(([, preset]) => pairOf(preset));
      expect(others).not.toContain(pairOf(RateLimits[name]));
    }
  });
});

// The partner form is per IP and keeps client addresses out of Upstash analytics.
describe("partner application cap", () => {
  it("is 5 a day per IP with analytics off", () => {
    expect(RateLimits.PARTNER_APPLY).toEqual({
      name: "PARTNER_APPLY",
      maxRequests: 5,
      windowInSeconds: 86400,
      analytics: false,
    });
  });
});

// JUDGE_ACCESS guards a shared access code. It has its own counter so the room
// cannot lock judges out, but it must never allow more guesses than FORM did.
describe("judge sign-in cap", () => {
  it("is no looser than the shared form limit it replaced", () => {
    expect(RateLimits.JUDGE_ACCESS.windowInSeconds).toBe(RateLimits.FORM.windowInSeconds);
    expect(RateLimits.JUDGE_ACCESS.maxRequests).toBeLessThan(RateLimits.FORM.maxRequests);
  });
});
