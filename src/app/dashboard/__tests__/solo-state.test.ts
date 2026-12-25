/** Where an account stands in a solo event, and that it only ever reads its own entry. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  impactLabMatchRun: { findFirst: vi.fn(), findUnique: vi.fn() },
  impactLabSubmission: { findUnique: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/impact-lab/results", () => ({ isResultsSnapshot: (value: unknown) => value !== null }));

import { loadSoloState } from "../solo-state";

const cohort = "impact-lab-season-finale-2026-12";
const LIVE = { cohort, status: "LIVE" as const };
const teams = [
  { id: "solo-me", name: "Me", memberIds: ["me"] },
  { id: "solo-other", name: "Other", memberIds: ["other"] },
];

function given(input: { closeAt?: Date | null; published?: boolean; entries?: string[]; run?: boolean } = {}) {
  const { closeAt = null, published = false, entries = [], run = true } = input;
  db.impactLabMatchRun.findFirst.mockResolvedValue(run ? { id: "run", result: { teams }, submissionsCloseAt: closeAt } : null);
  db.impactLabMatchRun.findUnique.mockResolvedValue({
    resultsPublishedAt: published ? new Date() : null,
    resultsSnapshot: published ? {} : null,
  });
  db.impactLabSubmission.findUnique.mockImplementation(async ({ where }) =>
    entries.includes(where.runId_teamId.teamId) ? { id: "s" } : null,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("loadSoloState", () => {
  it("follows the event and its closing time", async () => {
    given();
    expect((await loadSoloState({ cohort, status: "DRAFT" }, null)).stage).toBe("before");
    expect((await loadSoloState(LIVE, null)).stage).toBe("open");
    expect((await loadSoloState({ cohort, status: "CLOSED" }, null)).stage).toBe("closed");
    given({ closeAt: new Date(Date.now() - 60_000) });
    expect((await loadSoloState(LIVE, null)).stage).toBe("closed");
    given({ published: true, closeAt: new Date(Date.now() - 60_000) });
    expect((await loadSoloState(LIVE, null)).stage).toBe("published");
  });

  it("tells registered from entered", async () => {
    given({ entries: ["solo-me"] });
    expect(await loadSoloState(LIVE, "me")).toMatchObject({ registered: true, entered: true });
    given();
    expect(await loadSoloState(LIVE, "me")).toMatchObject({ registered: true, entered: false });
    given({ run: false });
    expect(await loadSoloState(LIVE, "me")).toMatchObject({ stage: "open", registered: true, entered: false });
  });

  it("never reads another member's entry", async () => {
    given({ entries: ["solo-other"] });
    expect((await loadSoloState(LIVE, "me")).entered).toBe(false);
    expect(db.impactLabSubmission.findUnique.mock.calls.map(([q]) => q.where.runId_teamId.teamId)).toEqual(["solo-me"]);

    vi.clearAllMocks();
    given({ entries: ["solo-other"] });
    expect((await loadSoloState(LIVE, null)).entered).toBe(false);
    expect((await loadSoloState(LIVE, "stranger")).entered).toBe(false);
    expect(db.impactLabSubmission.findUnique).not.toHaveBeenCalled();
  });
});

describe("loadSoloState for an unconfirmed address", () => {
  it("looks up no entry and claims no registration", async () => {
    given({ entries: ["solo-me"] });
    expect(await loadSoloState(LIVE, "me", true)).toMatchObject({ unverified: true, registered: false, entered: false });
    expect(db.impactLabSubmission.findUnique).not.toHaveBeenCalled();
  });
});
