/** The guest view exists only on the word of loadGuestStatus, and gives nothing away without it. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  status: vi.fn(),
  upcoming: vi.fn(),
  linked: vi.fn(),
  record: vi.fn(),
  run: vi.fn(),
  solo: vi.fn(),
  db: { impactLabMatchRun: { findUnique: vi.fn() }, event: { findUnique: vi.fn() } },
}));
vi.mock("@/lib/guest/guest-status", () => ({ loadGuestStatus: mocks.status }));
vi.mock("@/lib/data", () => ({ getUpcomingEvents: mocks.upcoming, getEvents: mocks.upcoming }));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.db }));
vi.mock("@/lib/impact-lab/event-store", () => ({ linkedCohortForPublicEvent: mocks.linked, getEventByCohort: mocks.record }));
vi.mock("@/lib/impact-lab/short-entry", () => ({ loadEntryRun: mocks.run }));
vi.mock("@/app/dashboard/solo-state", () => ({ loadSoloState: mocks.solo }));

import { findCardEvent, loadGuestNight } from "../guest-night";

const cohort = "impact-lab-season-finale-2026-12";
const event = (over: Record<string, unknown> = {}) => ({
  id: "e1", slug: "finale", title: "Season Finale", date: "2026-12-31", time: "5 PM", venue: "Hall", city: "Nairobi", cardOpen: true, ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upcoming.mockResolvedValue([event()]);
  mocks.linked.mockResolvedValue(cohort);
  mocks.record.mockResolvedValue({ cohort, status: "LIVE" });
  mocks.run.mockResolvedValue({ id: "run", closeAt: new Date("2026-12-31T17:30:00Z"), teams: [] });
  mocks.db.impactLabMatchRun.findUnique.mockResolvedValue({ submissionsOpenAt: new Date("2026-12-31T14:00:00Z") });
  mocks.solo.mockResolvedValue({ cohort, stage: "open", registered: true, entered: true });
});

describe("loadGuestNight", () => {
  it("is nothing for an account not on the list", async () => {
    mocks.status.mockResolvedValue("not-listed");
    expect(await loadGuestNight("u", [])).toBeNull();
    expect(mocks.solo).not.toHaveBeenCalled();
  });
  it("carries the night for a guest", async () => {
    mocks.status.mockResolvedValue("guest");
    expect(await loadGuestNight("u", [])).toMatchObject({
      status: "guest", cohort, stage: "open", sent: true,
      opensAt: "2026-12-31T14:00:00.000Z", closesAt: "2026-12-31T17:30:00.000Z",
    });
    expect(mocks.status).toHaveBeenCalledWith("u", "e1");
  });
  it("reads no entry for an unconfirmed account", async () => {
    mocks.status.mockResolvedValue("confirm-email");
    expect(await loadGuestNight("u", [])).toMatchObject({ status: "confirm-email", sent: false });
    expect(mocks.solo).toHaveBeenCalledWith(expect.anything(), null, true);
  });
  it("still works before the opening time column or the lab record exist", async () => {
    mocks.status.mockResolvedValue("guest");
    mocks.db.impactLabMatchRun.findUnique.mockRejectedValue(new Error("no column"));
    expect((await loadGuestNight("u", []))?.opensAt).toBeNull();
    mocks.record.mockResolvedValue(null);
    expect(await loadGuestNight("u", [])).toMatchObject({ stage: "before", sent: false });
  });
  it("is nothing when no solo night is coming or recent", async () => {
    mocks.linked.mockResolvedValue("team-lab-2026-11");
    expect(await loadGuestNight("u", [])).toBeNull();
    expect(mocks.status).not.toHaveBeenCalled();
  });
});

describe("findCardEvent", () => {
  it("prefers the solo night over an earlier card, and skips closed cards", async () => {
    mocks.upcoming.mockResolvedValue([event({ id: "m", slug: "meetup" }), event()]);
    mocks.linked.mockImplementation(async (id: string) => (id === "e1" ? cohort : null));
    expect((await findCardEvent())?.id).toBe("e1");
    mocks.upcoming.mockResolvedValue([event({ cardOpen: false })]);
    expect(await findCardEvent()).toBeNull();
  });
});
