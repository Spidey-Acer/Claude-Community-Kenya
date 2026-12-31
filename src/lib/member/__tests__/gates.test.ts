/** What stays shut to an unconfirmed address, whose reactions are "mine", and when the night begins. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  eventGuest: { findUnique: vi.fn(async () => ({ approvalStatus: "approved" })) },
  showcaseReaction: {
    rows: [{ submissionId: "s1", userId: "me", emoji: "🔥" }, { submissionId: "s1", userId: "other", emoji: "🚀" }],
    findMany: vi.fn(async ({ where }: { where: { userId: string } }) => db.showcaseReaction.rows.filter((r) => r.userId === where.userId)),
  },
  conversationsPage: { findMany: async () => [] },
  event: { findUnique: async () => null },
  impactLabMatchRun: { findUnique: async () => null },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/email-verification", () => ({ REQUIRE_EMAIL_VERIFICATION: true }));
vi.mock("@/lib/attending/hmac-email", () => ({ hmacEmail: () => "hash" }));
const upcoming = vi.hoisted(() => ({ event: {} as Record<string, unknown> }));
vi.mock("@/lib/data", () => ({ getUpcomingEvents: async () => [upcoming.event], getBlogPosts: async () => [] }));
vi.mock("@/lib/showcase/queries", () => ({
  getShowcasePosts: async () => ({ items: [{ id: "s1", slug: "p", title: "P", shortDescription: "", authorName: null, coverImageUrl: null, reactionCounts: {}, commentCount: 0, createdAt: "2026-12-01" }] }),
}));
vi.mock("@/lib/impact-lab/event-store", () => ({
  linkedCohortForPublicEvent: async () => "impact-lab-season-finale-2026-12",
  openRegistrationEvent: async () => null,
  getEventByCohort: async (cohort: string) => ({ cohort, status: "LIVE" }),
}));
const entry = vi.hoisted(() => vi.fn(async (_event: unknown, participantId: string | null, unverified: boolean) => ({
  cohort: "impact-lab-season-finale-2026-12", stage: "open" as const, registered: participantId !== null && !unverified, entered: false, unverified,
})));
vi.mock("@/app/dashboard/solo-state", () => ({ loadSoloState: entry }));
vi.mock("@/lib/impact-lab/short-entry", () => ({ loadEntryRun: async () => null }));

const guest = vi.hoisted(() => vi.fn(async () => "guest"));
vi.mock("@/lib/guest/guest-status", () => ({ loadGuestStatus: guest }));

import type { Account } from "../account";
import { loadCommunity } from "../community";
import type { LabEntry } from "../labs";
import { loadNextEvent } from "../next-event";
import { loadSoloNight } from "../solo";

const account = (emailVerified: boolean, emailConfirmedAt: Date | null = emailVerified ? new Date() : null): Account => ({
  id: "me", firstName: "A", lastName: "B", email: "a@example.test", phone: null, imageUrl: null, emailVerified, emailConfirmedAt, createdAt: new Date(), role: "MEMBER",
});
const lab = { cohort: "impact-lab-season-finale-2026-12", participantId: "p", solo: true, live: true, over: false, checkedIn: false } as LabEntry;
const at = (local: string) => vi.setSystemTime(new Date(`${local}:00+03:00`));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-26T12:00");
  upcoming.event = { id: "e", slug: "finale", title: "Finale", date: "2026-12-31", time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT", city: "Nairobi", venue: "Hall", status: "registration-open" };
});
afterEach(() => vi.useRealTimers());

describe("an unconfirmed address", () => {
  it("learns nothing from the guest list", async () => {
    expect((await loadNextEvent(account(true), []))?.mine).toBe("registered");
    expect((await loadNextEvent(account(false), []))?.mine).toBe("unknown");
  });
  it("is not called registered on the strength of emailVerified alone", async () => {
    for (const status of ["confirm-email", "not-listed"]) {
      guest.mockResolvedValueOnce(status);
      expect((await loadNextEvent(account(true), []))?.mine).toBe("unknown");
    }
    guest.mockRejectedValueOnce(new Error("down"));
    expect((await loadNextEvent(account(true), []))?.mine).toBe("unknown");
  });
  it("is shut out of the solo night when only emailVerified is set", async () => {
    const old = account(true, null)
    await loadSoloNight(old, [lab], await loadNextEvent(old, []))
    expect(entry).toHaveBeenLastCalledWith(expect.anything(), "p", true)
  })
  it("is shut out of the solo night's records", async () => {
    const coming = await loadNextEvent(account(false), []);
    expect((await loadSoloNight(account(false), [lab], coming))?.registered).toBe(false);
    expect(entry).toHaveBeenLastCalledWith(expect.anything(), "p", true);
  });
});

it("marks only my own reactions as mine", async () => {
  const [post] = await loadCommunity("me");
  expect(post).toMatchObject({ mine: ["🔥"] });
});

describe("the night", () => {
  const night = async (local: string) => {
    at(local);
    const coming = await loadNextEvent(account(true), [lab]);
    return { checkIn: coming?.checkInCohort !== null, night: (await loadSoloNight(account(true), [lab], coming))?.night };
  };
  it("opens check-in at the doors and the night at 17:00, not at midnight", async () => {
    expect(await night("2026-12-31T00:30")).toEqual({ checkIn: false, night: false });
    expect(await night("2026-12-31T15:59")).toEqual({ checkIn: false, night: false });
    expect(await night("2026-12-31T16:00")).toEqual({ checkIn: true, night: false });
    expect(await night("2026-12-31T17:00")).toEqual({ checkIn: true, night: true });
    expect(await night("2027-01-01T06:00")).toEqual({ checkIn: true, night: true });
  });
});

describe("a visitor who is not on the list", () => {
  it("is offered no card, in the event block or the top block", async () => {
    guest.mockResolvedValue("not-listed");
    const coming = await loadNextEvent(account(true), []);
    expect(coming).toMatchObject({ onList: false });
    expect((await loadSoloNight(account(true), [lab], coming))?.cardOpen).toBe(false);
    guest.mockResolvedValue("guest");
    const listed = await loadNextEvent(account(true), []);
    expect(listed).toMatchObject({ onList: true });
    expect((await loadSoloNight(account(true), [lab], listed))?.cardOpen).toBe(true);
  });
});
