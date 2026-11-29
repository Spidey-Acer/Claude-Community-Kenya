import { describe, expect, it } from "vitest";
import { RateLimits } from "../rate-limit";

// The Upstash prefix is built from max + window, so two presets with the same
// pair share one per-IP counter. Judges must not share the room's counter.
describe("judge rate-limit presets", () => {
  const pairOf = (preset: { maxRequests: number; windowInSeconds: number }) =>
    `${preset.maxRequests}-${preset.windowInSeconds}`;

  it("share no max-window pair with any other preset", () => {
    for (const name of ["JUDGE_ACCESS", "JUDGE_READ"] as const) {
      const others = Object.entries(RateLimits)
        .filter(([key]) => key !== name)
        .map(([, preset]) => pairOf(preset));
      expect(others).not.toContain(pairOf(RateLimits[name]));
    }
  });
});
