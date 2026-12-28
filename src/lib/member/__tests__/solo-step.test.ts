/** The Finale is a solo event: never a team or a profile, and a team lab keeps both. */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import type { Account } from "../account";
import { stepFacts } from "../facts";
import type { LabEntry } from "../labs";
import { nextStep } from "../next-step";
import type { NextEvent } from "../next-event";
import type { SoloNight } from "../solo";

const at = (local: string) => new Date(`${local}:00+03:00`);
const cohort = "impact-lab-season-finale-2026-12";
const account: Account = { id: "u", firstName: "A", lastName: "B", email: "a@example.test", phone: "1", imageUrl: "x", emailVerified: true, emailConfirmedAt: at("2026-01-01T00:00"), createdAt: at("2026-01-01T00:00"), role: "MEMBER" };
const lab = (solo: boolean): LabEntry => ({
  cohort: solo ? cohort : "team-lab", eventName: "Lab", participantId: "p", solo, live: true, teamName: "A B", projectName: null, result: null,
  cardPath: null, resultsPublishedAt: null, submissionsCloseAt: at("2027-01-01T07:00"), submitted: false, checkedIn: false, profileDone: false, publicEventId: null, over: false,
});
const event: NextEvent = {
  slug: "finale", title: "Season Finale", date: "2026-12-31", time: "", city: "Nairobi", venue: "Hall", startsAt: "", onNow: false,
  soldOut: false, mine: "unknown", registerUrl: "https://lu.ma/x", checkInCohort: null, lab: null, cohort, cardOpen: true, onList: false,
};
const night = (over: Partial<SoloNight> = {}, state: Partial<SoloNight["state"]> = {}): SoloNight => ({
  state: { cohort, stage: "open", registered: true, entered: false, ...state },
  registered: true, night: false, eventHref: "/events/finale", cardOpen: true, full: false, closesAt: at("2027-01-01T07:00"), publishedAt: null, ...over,
});
const step = (now: string, solo: SoloNight | null, ev: NextEvent | null, labs: LabEntry[] = [lab(true)]) =>
  nextStep(stepFacts(account, labs, ev, at(now), solo), at(now));

describe("solo night", () => {
  it("sends a sold-out event to its page, and never says why", () => {
    const s = step("2026-12-26T12:00", night({ registered: false }, { registered: false }), { ...event, soldOut: true }, []);
    expect(s.action).toEqual({ label: "See the event page", href: "/events/finale" });
    expect(JSON.stringify(s)).not.toMatch(/\bfull\b|waitlist|lu\.ma/i);
  });
  it("before the night: make your card and what to bring", () => {
    const s = step("2026-12-26T12:00", night(), { ...event, mine: "registered" });
    expect(s.action?.label).toBe("Make my card");
    expect(s.body).toContain("Bring a charged laptop");
  });
  it("on the night: send in your entry, with the deadline, through midnight", () => {
    for (const now of ["2026-12-31T17:30", "2027-01-01T06:30"]) {
      const s = step(now, night({ night: true }), { ...event, mine: "registered" });
      expect(s.action).toEqual({ label: "Send in your entry", href: `/enter/${cohort}` });
      expect(s.deadline).toBe(at("2027-01-01T07:00").toISOString());
    }
  });
  it("a shut window days ahead does not headline the card", () => {
    expect(step("2026-12-26T12:00", night({}, { stage: "closed" }), { ...event, mine: "registered" }).action?.label).toBe("Make my card");
    expect(step("2027-01-01T07:30", night({ night: true }, { stage: "closed" }), { ...event, mine: "registered" }).title).toBe("Entries are closed");
  });
  it("a full night: no entry button without a registration, only the event page", () => {
    const s = step("2026-12-31T18:00", night({ night: true, full: true, registered: false }, { registered: false }), { ...event, soldOut: true, onNow: true }, []);
    expect(s.action?.label).toBe("See the event page");
  });
  it("on the night the entry comes before another lab's results", () => {
    const other = { ...lab(false), live: false, resultsPublishedAt: at("2026-12-30T12:00") };
    const s = step("2026-12-31T18:00", night({ night: true }), { ...event, mine: "registered", onNow: true }, [lab(true), other]);
    expect(s.action?.label).toBe("Send in your entry");
  });
  it("then results, once published", () => {
    const s = step("2027-01-03T12:00", night({ publishedAt: at("2027-01-02T12:00"), eventHref: null }, { stage: "published", entered: true }), null);
    expect(s.title).toBe("Results are in");
  });
  it("never mentions a team or a matching profile at any stage", () => {
    for (const stage of ["before", "open", "closed", "published"] as const) {
      const s = step("2026-12-31T18:00", night({ publishedAt: at("2026-12-31T17:00") }, { stage }), { ...event, mine: "registered" });
      expect(["team", "matching", "submit"]).not.toContain(s.kind);
      expect(`${s.title} ${s.body}`).not.toMatch(/team|matching/i);
    }
  });
  it("gives a solo lab no team step even when its card could not be loaded", () => {
    expect(["team", "matching", "submit"]).not.toContain(step("2026-12-31T18:00", null, null).kind);
  });
  it("registered for a solo lab with no listing: the solo card, not a registration prompt", () => {
    const s = step("2026-12-26T12:00", night({ eventHref: null }), { ...event, cohort: "other" });
    expect(s.title).toBe("You are registered for a solo build");
    expect(s.action?.href).toBe(`/enter/${cohort}`);
  });
  it("a lab long over does not lead the card", () => {
    const stale = { ...lab(false), over: true };
    expect(step("2026-12-26T12:00", null, null, [stale]).kind).toBe("share");
  });
  it("leaves a team event with its team steps", () => {
    const teamEvent = { ...event, cohort: "team-lab", mine: "registered" as const };
    expect(step("2026-12-31T18:00", null, teamEvent, [lab(false)]).kind).toBe("submit");
    expect(step("2026-12-31T18:00", null, teamEvent, [{ ...lab(false), teamName: null }]).kind).toBe("matching");
    expect(step("2027-01-01T08:00", null, teamEvent, [lab(false)]).kind).toBe("team");
  });
});

describe("a full solo night after entries close", () => {
  it("says they are closed and results follow, with nothing about places", () => {
    const s = step("2027-01-01T07:30", night({ night: true, full: true, registered: false }, { registered: false, stage: "closed" }), { ...event, soldOut: true, onNow: true }, []);
    expect(s.title).toBe("Entries are closed");
    expect(s.body).toContain("Results appear here");
    expect(s.action).toBeNull();
  });
});
