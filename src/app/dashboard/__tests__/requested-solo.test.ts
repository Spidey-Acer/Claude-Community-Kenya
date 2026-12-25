/** A link that names a solo event shows that event, registered or not. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ getEventByCohort: vi.fn() }));
vi.mock("@/lib/impact-lab/event-store", () => store);
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { requestedSoloEvent } from "../solo-state";

const solo = "impact-lab-season-finale-2026-12";

describe("requestedSoloEvent", () => {
  beforeEach(() => store.getEventByCohort.mockResolvedValue({ cohort: solo, status: "LIVE" }));

  it("is the named solo event for an account with no registration for it", async () => {
    expect(await requestedSoloEvent(solo, ["impact-lab-2026-07"])).toMatchObject({ cohort: solo });
  });
  it("leaves a member's own event, a team event and no name alone", async () => {
    expect(await requestedSoloEvent(solo, [solo])).toBeNull();
    expect(await requestedSoloEvent("impact-lab-2026-07", [])).toBeNull();
    expect(await requestedSoloEvent(null, [])).toBeNull();
  });
  it("never opens an event that is not public yet or has been put away", async () => {
    for (const status of ["DRAFT", "ARCHIVED"]) {
      store.getEventByCohort.mockResolvedValue({ cohort: solo, status });
      expect(await requestedSoloEvent(solo, [])).toBeNull();
    }
  });
});
