/** Turns what the sections loaded into the facts the next-step card decides on. */
import { missingFromProfile, needsConfirm, type Account } from "./account";
import type { LabEntry } from "./labs";
import type { NextEvent } from "./next-event";
import type { SoloNight } from "./solo";
import type { StepFacts } from "./next-step";

export function stepFacts(account: Account, labs: LabEntry[], event: NextEvent | null, now: Date, solo: SoloNight | null = null): StepFacts {
  // A solo night has teams of one in its run; none of the team steps apply to it.
  const teamLabs = labs.filter((l) => !l.solo);
  const live = teamLabs.filter((l) => l.live && !l.over);
  const results = teamLabs
    .filter((l) => l.resultsPublishedAt && l.teamName)
    .sort((a, b) => b.resultsPublishedAt!.getTime() - a.resultsPublishedAt!.getTime())[0];
  const submitting = live.find((l) => l.teamName && l.submissionsCloseAt && l.submissionsCloseAt > now);
  const team = live.find((l) => l.teamName && !l.resultsPublishedAt);
  const unfilled = live.find((l) => !l.teamName && !l.profileDone && !l.resultsPublishedAt);
  const matching = unfilled ? { eventName: unfilled.eventName, cohort: unfilled.cohort } : (event?.lab ?? null);
  return {
    needsConfirm: needsConfirm(account),
    solo,
    results: results ? { eventName: results.eventName, cohort: results.cohort, publishedAt: results.resultsPublishedAt! } : null,
    submission: submitting
      ? { teamName: submitting.teamName!, cohort: submitting.cohort, closesAt: submitting.submissionsCloseAt!, submitted: submitting.submitted }
      : null,
    team: team ? { teamName: team.teamName!, cohort: team.cohort, eventName: team.eventName } : null,
    // Joining an open lab is offered only once the member is registered for its event.
    matchingProfile: unfilled || event?.mine === "registered" ? matching : null,
    unregistered:
      // A sold-out solo night still points at its event page after the start: there is no walk-in entry.
      // With the address unproven for a solo night the list is unread: nothing is claimed either way.
      !solo?.state.unverified && event && event.mine === "unknown" && (!event.onNow || (solo?.full && solo.eventHref !== null))
        ? { title: event.title, eventHref: `/events/${event.slug}`, registerUrl: event.registerUrl, full: event.soldOut }
        : null,
    missingProfile: missingFromProfile(account),
  };
}
