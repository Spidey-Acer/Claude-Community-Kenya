/** The next event and where this member stands with it. */
import { getUpcomingEvents } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import { hmacEmail } from "@/lib/attending/hmac-email";
import { APPROVED_STATUS } from "@/lib/attending/parse-guest-csv";
import { isEventOnNow, isEventToday } from "@/lib/event-dates";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { linkedCohortForPublicEvent, openRegistrationEvent } from "@/lib/impact-lab/event-store";
import { needsConfirm, type Account } from "./account";
import { eventStart } from "./countdown";
import type { LabEntry } from "./labs";

export interface NextEvent {
  slug: string;
  title: string;
  date: string;
  time: string;
  city: string;
  venue: string;
  startsAt: string;
  onNow: boolean;
  soldOut: boolean;
  cardOpen: boolean;
  /** The Impact Lab held at this event, when one is linked. */
  cohort: string | null;
  /** "unknown" is not "not registered": the guest list only holds what was imported. */
  mine: "checked-in" | "registered" | "unknown";
  registerUrl: string | null;
  /** Set on the day for a lab participant who has not checked in yet. */
  checkInCohort: string | null;
  /** The open lab at this event that the member has not joined. */
  lab: { cohort: string; eventName: string } | null;
}

async function onGuestList(eventId: string, account: Account): Promise<boolean> {
  if (needsConfirm(account)) return false;
  let emailHmac: string;
  try {
    emailHmac = hmacEmail(account.email);
  } catch {
    return false; // no key in this deployment: we cannot tell
  }
  const guest = await prisma.eventGuest.findUnique({
    where: { eventId_emailHmac: { eventId, emailHmac } },
    select: { approvalStatus: true },
  });
  return guest?.approvalStatus === APPROVED_STATUS;
}

/** A full event still takes a waitlist on Luma; the public event shape drops the link. */
async function waitlistUrl(eventId: string | undefined): Promise<string | null> {
  if (!eventId) return null;
  const row = await prisma.event.findUnique({ where: { id: eventId }, select: { lumaUrl: true, registrationUrl: true } });
  return row?.registrationUrl ?? row?.lumaUrl ?? null;
}

/** The lab behind an event. The ticket still shows if it cannot be read. */
async function labAt(id: string | undefined, slug: string, title: string): Promise<string | null> {
  if (!id) return null;
  try {
    return await linkedCohortForPublicEvent(id, slug, title);
  } catch (error) {
    console.error("[MEMBER_HOME] event lab link failed:", error);
    return null;
  }
}

export async function loadNextEvent(account: Account, labs: LabEntry[]): Promise<NextEvent | null> {
  const [event] = await getUpcomingEvents();
  if (!event) return null;

  const cohort = await labAt(event.id, event.slug, event.title);
  const myLab = cohort ? (labs.find((l) => l.cohort === cohort) ?? null) : null;
  const registered = Boolean(myLab) || (event.id ? await onGuestList(event.id, account) : false);
  const open = cohort && !myLab ? await openRegistrationEvent() : null;
  // The doors open an hour before the start (16:00 for the Finale) and stay open while it runs.
  const doorsOpen =
    isEventOnNow(event.date, event.time) ||
    (isEventToday(event.date) && Date.now() >= eventStart(event.date, event.time).getTime() - 60 * 60 * 1000);

  return {
    slug: event.slug,
    title: event.title,
    date: event.date,
    time: event.time,
    city: event.city,
    venue: event.venue,
    startsAt: eventStart(event.date, event.time).toISOString(),
    onNow: isEventOnNow(event.date, event.time),
    soldOut: event.status === "sold-out",
    cardOpen: event.cardOpen !== false,
    cohort,
    mine: myLab?.checkedIn ? "checked-in" : registered ? "registered" : "unknown",
    registerUrl: registered ? null : event.status === "sold-out" ? await waitlistUrl(event.id) : (event.registrationUrl ?? event.lumaUrl ?? null),
    checkInCohort: myLab && myLab.live && !myLab.checkedIn && doorsOpen ? myLab.cohort : null,
    lab: open && open.cohort === cohort && !formatForCohort(open.cohort).shortEntry ? { cohort: open.cohort, eventName: open.name } : null,
  };
}
