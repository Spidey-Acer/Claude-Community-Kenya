/**
 * The night as this account may see it. The only way in is loadGuestStatus:
 * "not-listed" gets nothing here, and an unconfirmed address gets the event's
 * public facts and nothing about itself.
 */
import { loadSoloState } from "@/app/dashboard/solo-state";
import type { SoloStage } from "@/components/member/solo-event-copy";
import { getEvents, getUpcomingEvents } from "@/lib/data";
import { loadGuestStatus } from "@/lib/guest/guest-status";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { getEventByCohort, linkedCohortForPublicEvent } from "@/lib/impact-lab/event-store";
import { loadEntryRun } from "@/lib/impact-lab/short-entry";
import { prisma } from "@/lib/prisma";
import type { Event } from "@/lib/types";
import type { LabEntry } from "./labs";
import { RESULTS_HEADLINE_DAYS } from "./next-step";

export type NightEvent = Pick<Event, "slug" | "title" | "date" | "time" | "venue" | "city"> & {
  id: string;
  cardOpen: boolean;
};

export interface GuestNight {
  status: "confirm-email" | "guest";
  event: NightEvent;
  cohort: string;
  stage: SoloStage;
  sent: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

type Listed = NightEvent & { cohort: string | null };

const nightEvent = (e: Event, cohort: string | null): Listed => ({
  id: e.id!, slug: e.slug, title: e.title, date: e.date, time: e.time, venue: e.venue, city: e.city,
  cardOpen: Boolean(e.cardOpen), cohort,
});

const isSolo = (cohort: string | null) => Boolean(cohort && formatForCohort(cohort).shortEntry);

async function withCohorts(all: Event[]): Promise<Listed[]> {
  const events = all.filter((e) => e.id);
  return Promise.all(events.map(async (e) => nightEvent(e, await linkedCohortForPublicEvent(e.id!, e.slug, e.title))));
}

/**
 * The event the card is made for: the solo night first, else the next one with a
 * card. A card stays open all of its day, after the event itself has ended.
 */
export async function findCardEvent(): Promise<Listed | null> {
  const cards = (await getEvents()).filter((e) => e.cardOpen).sort((a, b) => a.date.localeCompare(b.date));
  const open = await withCohorts(cards);
  return open.find((e) => isSolo(e.cohort)) ?? open[0] ?? null;
}

/** After the night the event is no longer coming: find it through the account's own lab. */
async function pastNight(labs: LabEntry[]): Promise<Listed | null> {
  const lab = labs.find(
    (l) =>
      l.solo &&
      ((l.live && !l.over) ||
        (l.resultsPublishedAt && Date.now() - l.resultsPublishedAt.getTime() < RESULTS_HEADLINE_DAYS * 24 * 60 * 60 * 1000)),
  );
  if (!lab?.publicEventId) return null;
  const row = await prisma.event.findUnique({
    where: { id: lab.publicEventId },
    select: { id: true, slug: true, title: true, date: true, time: true, venue: true, city: true },
  });
  return row && { ...row, date: row.date.toISOString().slice(0, 10), cardOpen: false, cohort: lab.cohort };
}

/** Null until an opening time is set, and where the database does not have the column yet. */
async function opensAtFor(runId: string): Promise<string | null> {
  try {
    const run = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: { submissionsOpenAt: true } });
    return run?.submissionsOpenAt?.toISOString() ?? null;
  } catch {
    console.error("[GUEST_NIGHT] opening time unread");
    return null;
  }
}

export async function loadGuestNight(userId: string, labs: LabEntry[]): Promise<GuestNight | null> {
  const found = (await withCohorts(await getUpcomingEvents())).find((e) => isSolo(e.cohort)) ?? (await pastNight(labs));
  if (!found?.cohort) return null;
  const { cohort, ...event } = found;
  const status = await loadGuestStatus(userId, event.id);
  if (status === "not-listed") return null;

  const [record, run] = await Promise.all([getEventByCohort(cohort), loadEntryRun(cohort)]);
  const guest = status === "guest";
  const mine = guest ? (labs.find((l) => l.cohort === cohort)?.participantId ?? null) : null;
  const state = record ? await loadSoloState(record, mine, !guest) : null;
  return {
    status,
    event,
    cohort,
    stage: state?.stage ?? "before",
    sent: guest && (state?.entered ?? false),
    opensAt: run ? await opensAtFor(run.id) : null,
    closesAt: run?.closeAt?.toISOString() ?? null,
  };
}
