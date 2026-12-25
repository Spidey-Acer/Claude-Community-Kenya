import { prisma } from "@/lib/prisma";
import type { SoloState } from "@/components/member/solo-event-copy";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { getEventByCohort, type EventRecord } from "@/lib/impact-lab/event-store";
import { isResultsSnapshot } from "@/lib/impact-lab/results";
import { entryState, loadEntryRun } from "@/lib/impact-lab/short-entry";
import { findTeamFor } from "@/lib/impact-lab/submission-state";

/**
 * The solo event a `?cohort=` link names, for an account not registered for it.
 * Without this the page falls back to whatever else is open, teams and all.
 */
export async function requestedSoloEvent(
  requested: string | null,
  memberCohorts: readonly string[],
): Promise<EventRecord | null> {
  if (!requested || memberCohorts.includes(requested) || !formatForCohort(requested).shortEntry) return null;
  const event = await getEventByCohort(requested);
  return event && event.status !== "DRAFT" && event.status !== "ARCHIVED" ? event : null;
}

/** Where this account stands in a solo event. `participantId` is null when unregistered. */
export async function loadSoloState(
  event: Pick<EventRecord, "cohort" | "status">,
  participantId: string | null,
  unverified = false,
): Promise<SoloState> {
  const run = await loadEntryRun(event.cohort);
  const published = run
    ? await prisma.impactLabMatchRun.findUnique({
        where: { id: run.id },
        select: { resultsPublishedAt: true, resultsSnapshot: true },
      })
    : null;
  // An entry is stored as a team of one; being on it is not having sent it.
  const place = run && participantId && !unverified ? findTeamFor(run.teams, participantId) : null;
  const entry =
    run && place
      ? await prisma.impactLabSubmission.findUnique({
          where: { runId_teamId: { runId: run.id, teamId: place.teamId } },
          select: { id: true },
        })
      : null;
  const window = entryState(event, run?.closeAt ?? null, new Date());

  return {
    cohort: event.cohort,
    stage:
      published?.resultsPublishedAt && isResultsSnapshot(published.resultsSnapshot)
        ? "published"
        : window === "not_open"
          ? "before"
          : window,
    unverified,
    registered: participantId !== null && !unverified,
    entered: entry !== null,
  };
}
