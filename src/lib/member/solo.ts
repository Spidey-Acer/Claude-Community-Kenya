/** The solo night this member is in or coming to: no team, no matching, an entry page. */
import { prisma } from "@/lib/prisma";
import { loadSoloState } from "@/app/dashboard/solo-state";
import type { SoloState } from "@/components/member/solo-event-copy";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { getEventByCohort } from "@/lib/impact-lab/event-store";
import { loadEntryRun } from "@/lib/impact-lab/short-entry";
import type { Account } from "./account";
import type { LabEntry } from "./labs";
import type { NextEvent } from "./next-event";

export interface SoloNight {
  state: SoloState;
  registered: boolean;
  /** The coming event is this one and it has started. */
  night: boolean;
  /** Null once the event is no longer upcoming. */
  eventHref: string | null;
  cardOpen: boolean;
  /** The coming event is full: only those registered may be told to enter. */
  full: boolean;
  closesAt: Date | null;
  publishedAt: Date | null;
}

export async function loadSoloNight(account: Account, labs: LabEntry[], event: NextEvent | null): Promise<SoloNight | null> {
  const isSolo = (c: string) => Boolean(formatForCohort(c).shortEntry);
  const coming = event?.cohort && isSolo(event.cohort) ? event : null;
  const cohort = coming?.cohort ?? labs.find((l) => l.solo && ((l.live && !l.over) || l.resultsPublishedAt))?.cohort;
  if (!cohort) return null;
  const record = await getEventByCohort(cohort);
  if (!record) return null;

  const mine = labs.find((l) => l.cohort === cohort);
  const [state, run] = await Promise.all([
    loadSoloState(record, mine?.participantId ?? null, !account.emailConfirmedAt),
    loadEntryRun(cohort),
  ]);
  const published = state.stage === "published" && run
    ? await prisma.impactLabMatchRun.findUnique({ where: { id: run.id }, select: { resultsPublishedAt: true } })
    : null;

  return {
    state,
    registered: state.registered || (coming !== null && coming.mine !== "unknown"),
    night: coming?.onNow ?? false,
    eventHref: coming ? `/events/${coming.slug}` : null,
    cardOpen: Boolean(coming?.cardOpen && coming.onList),
    full: coming?.soldOut ?? false,
    closesAt: run?.closeAt ?? null,
    publishedAt: published?.resultsPublishedAt ?? null,
  };
}
