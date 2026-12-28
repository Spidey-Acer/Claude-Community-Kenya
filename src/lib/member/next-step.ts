/** The one thing to do next. First match wins; `now` is passed in. */
import { soloCopy } from "@/components/member/solo-event-copy";
import { countdownLabel } from "./countdown";
import { CARD_PATH, NOT_LISTED } from "./guest-view";
import type { SoloNight } from "./solo";

/** How long published results stay the headline before the next event takes over. */
export const RESULTS_HEADLINE_DAYS = 14;

export interface StepFacts {
  needsConfirm: boolean;
  /** The solo event this member is in or coming to, if any. */
  solo: SoloNight | null;
  results: { eventName: string; cohort: string; publishedAt: Date } | null;
  submission: { teamName: string; cohort: string; closesAt: Date; submitted: boolean } | null;
  team: { teamName: string; cohort: string; eventName: string } | null;
  matchingProfile: { eventName: string; cohort: string } | null;
  /** The coming event, when we hold no registration for this member. */
  unregistered: { title: string; eventHref: string; registerUrl: string | null; full: boolean } | null;
  missingProfile: string[];
}

export interface StepAction {
  label: string;
  href: string;
  external?: boolean;
}

export interface NextStep {
  kind: "confirm" | "results" | "solo" | "submit" | "team" | "matching" | "register" | "profile" | "share";
  title: string;
  body: string;
  action: StepAction | null;
  secondary?: StepAction;
  /** ISO instant the card counts down to. */
  deadline?: string;
}

const recent = (published: Date, now: Date) => {
  const age = now.getTime() - published.getTime();
  return age >= 0 && age < RESULTS_HEADLINE_DAYS * 24 * 60 * 60 * 1000;
};

/** The solo night's own steps: card and what to bring, then the entry on the night, then results. */
function soloStep(solo: SoloNight, now: Date): NextStep | null {
  // An unproven address keeps its ordinary next step; the dashboard asks for the proof on its own card.
  if (solo.state.unverified) return null;
  const copy = soloCopy(solo.state);
  const step = (action: StepAction | null, extra?: Partial<NextStep>): NextStep => ({ kind: "solo", title: copy.title, body: copy.description, action, ...extra });
  const { stage, entered } = solo.state;
  const deadline = solo.closesAt && solo.closesAt > now ? solo.closesAt.toISOString() : undefined;

  if (stage === "published") {
    return solo.publishedAt && recent(solo.publishedAt, now) && (solo.registered || entered) ? step(copy.action) : null;
  }
  // A window shut before the night has come says nothing yet: the member still needs the card and what to bring.
  const ahead = solo.eventHref !== null && !solo.night && solo.publishedAt === null;
  if (stage === "closed" && !(ahead && !entered)) return solo.registered || entered || (solo.night && solo.full) ? step(null) : null;
  if (entered) return step(copy.action, { deadline });
  // On the night anyone in the room may enter, unless the event is full.
  if (stage === "open" && solo.night && (solo.registered || !solo.full)) {
    return step(copy.action && { label: "Send in your entry", href: copy.action.href }, { deadline });
  }
  if (!solo.registered) return null;
  // No public listing to date it by: the lab itself is all there is to go on.
  if (!solo.eventHref) return step(copy.action);
  if (!solo.cardOpen) return null;
  const before = soloCopy({ ...solo.state, stage: "before" });
  return {
    kind: "solo",
    title: before.title,
    body: before.description,
    action: { label: "Make my card", href: CARD_PATH },
    secondary: { label: "Event page", href: solo.eventHref },
  };
}

const lab = (cohort: string) => `/dashboard/impact-lab?cohort=${encodeURIComponent(cohort)}`;

export function nextStep(f: StepFacts, now: Date): NextStep {
  if (f.needsConfirm) {
    return { kind: "confirm", title: "Confirm your email address", body: "We sent you a link. It opens your team, your results and your registrations.", action: null };
  }
  const own = f.solo ? soloStep(f.solo, now) : null;
  // Tonight's entry cannot wait; another lab's results can.
  if (own && f.solo?.night) return own;
  if (f.results && recent(f.results.publishedAt, now)) {
    return { kind: "results", title: "Results are out", body: `See how your team did at ${f.results.eventName}.`, action: { label: "See your results", href: lab(f.results.cohort) } };
  }
  if (own) return own;
  if (f.submission && f.submission.closesAt.getTime() > now.getTime()) {
    const { teamName, submitted, closesAt, cohort } = f.submission;
    return {
      kind: "submit",
      title: submitted ? "Your project is in" : "Submissions are open",
      body: submitted
        ? `${teamName} can still edit it until submissions close ${countdownLabel(closesAt, now)}.`
        : `${teamName} has not submitted yet. Submissions close ${countdownLabel(closesAt, now)}.`,
      action: { label: submitted ? "Check your entry" : "Submit your project", href: lab(cohort) },
      deadline: closesAt.toISOString(),
    };
  }
  if (f.team) {
    return { kind: "team", title: "Your team is ready", body: `You are in ${f.team.teamName} for ${f.team.eventName}. Meet your teammates.`, action: { label: "Meet your team", href: lab(f.team.cohort) } };
  }
  if (f.matchingProfile) {
    return { kind: "matching", title: "Fill in your matching profile", body: `Two minutes. It is how we place you on a team for ${f.matchingProfile.eventName}.`, action: { label: "Fill it in", href: lab(f.matchingProfile.cohort) } };
  }
  if (f.unregistered) {
    const { title, eventHref, registerUrl, full } = f.unregistered;
    // Nothing here says why a place cannot be taken.
    if (full) {
      return { kind: "register", title, body: NOT_LISTED, action: { label: "See the event page", href: eventHref } };
    }
    return {
      kind: "register",
      title: `Register for ${title}`,
      body: NOT_LISTED,
      action: registerUrl ? { label: "Register", href: registerUrl, external: true } : { label: "See the event", href: eventHref },
      secondary: registerUrl ? { label: "See the event", href: eventHref } : undefined,
    };
  }
  if (f.missingProfile.length > 0) {
    return { kind: "profile", title: "Finish your profile", body: `Add ${f.missingProfile.join(" and ")} so people can put a face to your name.`, action: { label: "Finish it", href: "#profile" } };
  }
  return { kind: "share", title: "Share what you are building", body: "A half-finished project counts. Show it and ask for the help you need.", action: { label: "Share a project", href: "/showcase/submit" } };
}
