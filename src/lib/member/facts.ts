/** Turns what the sections loaded into the facts the next-step card decides on. */
import { missingFromProfile, needsConfirm, type Account } from "./account";
import type { LabEntry } from "./labs";
import type { NextEvent } from "./next-event";
import type { StepFacts } from "./next-step";

export function stepFacts(account: Account, labs: LabEntry[], event: NextEvent | null, now: Date): StepFacts {
  const live = labs.filter((l) => l.live);
  const results = labs
    .filter((l) => l.resultsPublishedAt && l.teamName)
    .sort((a, b) => b.resultsPublishedAt!.getTime() - a.resultsPublishedAt!.getTime())[0];
  const submitting = live.find((l) => l.teamName && l.submissionsCloseAt && l.submissionsCloseAt > now);
  const team = live.find((l) => l.teamName && !l.resultsPublishedAt);
  const unfilled = live.find((l) => !l.teamName && !l.profileDone && !l.resultsPublishedAt);
  const matching = unfilled ? { eventName: unfilled.eventName, cohort: unfilled.cohort } : (event?.lab ?? null);
  return {
    needsConfirm: needsConfirm(account),
    results: results ? { eventName: results.eventName, cohort: results.cohort, publishedAt: results.resultsPublishedAt! } : null,
    submission: submitting
      ? { teamName: submitting.teamName!, cohort: submitting.cohort, closesAt: submitting.submissionsCloseAt!, submitted: submitting.submitted }
      : null,
    team: team ? { teamName: team.teamName!, cohort: team.cohort, eventName: team.eventName } : null,
    // Joining an open lab is offered only once the member is registered for its event.
    matchingProfile: unfilled || event?.mine === "registered" ? matching : null,
    unregistered:
      event && event.mine === "unknown" && !event.soldOut && !event.onNow
        ? { title: event.title, eventHref: `/events/${event.slug}`, registerUrl: event.registerUrl }
        : null,
    missingProfile: missingFromProfile(account),
  };
}
