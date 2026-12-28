import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_LISTED } from "../guest-view";
import { nextStep } from "../next-step";

/** Peter's rule, for everyone: never say the night is full, and no word about a waitlist. */
describe("dashboard wording", () => {
  it.each(["src/components/member/NextEventCard.tsx", "src/lib/member/next-step.ts"])("%s shows neither", (file) => {
    const code = readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/"Full"|is full|waitlist/i);
  });
});

describe("a visitor's words", () => {
  it("are the same in the top block and on the card page", () => {
    expect(NOT_LISTED).toBe(
      "We do not hold a registration for your account. If you used another email on Luma, sign up with that one.",
    );
    const top = nextStep(
      { needsConfirm: false, solo: null, results: null, submission: null, team: null, matchingProfile: null, missingProfile: [],
        unregistered: { title: "Finale", eventHref: "/events/finale", registerUrl: null, full: false } },
      new Date(),
    );
    expect(top.body).toBe(NOT_LISTED);
  });
  it("offers the card in the event block only to someone on the list", () => {
    const code = readFileSync(join(process.cwd(), "src/components/member/NextEventCard.tsx"), "utf8");
    expect(code).toContain("event.cardOpen && event.onList");
  });
});
