import { describe, expect, it } from "vitest";
import { countdownLabel, eventStart } from "../countdown";
import { nextStep, type StepFacts } from "../next-step";

const at = (local: string) => new Date(`${local}:00+03:00`);
const none: StepFacts = { solo: null, needsConfirm: false, results: null, submission: null, team: null, matchingProfile: null, unregistered: null, missingProfile: [] };
const all: StepFacts = {
  solo: null,
  needsConfirm: true,
  results: { eventName: "Finale", cohort: "f", publishedAt: at("2027-01-01T08:00") },
  submission: { teamName: "Ndovu", cohort: "f", closesAt: at("2027-01-02T07:00"), submitted: false },
  team: { teamName: "Ndovu", cohort: "f", eventName: "Finale" },
  matchingProfile: { eventName: "Finale", cohort: "f" },
  unregistered: { title: "Finale", eventHref: "/events/finale", registerUrl: "https://lu.ma/x", full: false },
  missingProfile: ["a photo"],
};

describe("next step", () => {
  it("takes the first match, in the brief's order", () => {
    const facts = { ...all };
    const now = at("2027-01-01T09:00");
    const order: [keyof StepFacts, string][] = [
      ["needsConfirm", "confirm"], ["results", "results"], ["submission", "submit"], ["team", "team"],
      ["matchingProfile", "matching"], ["unregistered", "register"], ["missingProfile", "profile"],
    ];
    for (const [key, kind] of order) {
      expect(nextStep(facts, now).kind).toBe(kind);
      Object.assign(facts, { [key]: none[key] });
    }
    expect(nextStep(facts, now).kind).toBe("share");
  });

  it("counts down to the Finale's close through the night and drops it at the deadline", () => {
    const facts = { ...none, submission: { teamName: "Ndovu", cohort: "f", closesAt: at("2027-01-01T07:00"), submitted: false }, team: all.team };
    expect(nextStep(facts, at("2026-12-31T17:00")).body).toContain("in 14 hours");
    expect(nextStep(facts, at("2027-01-01T06:59")).body).toContain("in 1 minute");
    expect(nextStep(facts, at("2027-01-01T07:00")).kind).toBe("team");
  });

  it("stops leading with results after two weeks", () => {
    const facts = { ...none, results: all.results };
    expect(nextStep(facts, at("2027-01-14T08:00")).kind).toBe("results");
    expect(nextStep(facts, at("2027-01-15T08:00")).kind).toBe("share");
  });
});

describe("countdown", () => {
  const start = eventStart("2026-12-31", "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT");
  it("starts the Finale at 17:00 Nairobi", () => expect(start).toEqual(at("2026-12-31T17:00")));
  it("counts Nairobi days, then hours, then minutes", () => {
    expect(countdownLabel(start, at("2026-12-25T23:30"))).toBe("in 6 days");
    expect(countdownLabel(start, at("2026-12-31T09:00"))).toBe("in 8 hours");
    expect(countdownLabel(start, at("2026-12-31T16:30"))).toBe("in 30 minutes");
    expect(countdownLabel(start, at("2027-01-01T00:01"))).toBe("now");
  });
});
