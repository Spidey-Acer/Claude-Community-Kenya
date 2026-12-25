/** The one thing to do next. First match wins; `now` is passed in. */
import { countdownLabel } from "./countdown";

/** How long published results stay the headline before the next event takes over. */
export const RESULTS_HEADLINE_DAYS = 14;

export interface StepFacts {
  needsConfirm: boolean;
  results: { eventName: string; cohort: string; publishedAt: Date } | null;
  submission: { teamName: string; cohort: string; closesAt: Date; submitted: boolean } | null;
  team: { teamName: string; cohort: string; eventName: string } | null;
  matchingProfile: { eventName: string; cohort: string } | null;
  /** The coming event, when we hold no registration for this member. */
  unregistered: { title: string; eventHref: string; registerUrl: string | null } | null;
  missingProfile: string[];
}

export interface StepAction {
  label: string;
  href: string;
  external?: boolean;
}

export interface NextStep {
  kind: "confirm" | "results" | "submit" | "team" | "matching" | "register" | "profile" | "share";
  title: string;
  body: string;
  action: StepAction | null;
  secondary?: StepAction;
  /** ISO instant the card counts down to. */
  deadline?: string;
}

const lab = (cohort: string) => `/dashboard/impact-lab?cohort=${encodeURIComponent(cohort)}`;

export function nextStep(f: StepFacts, now: Date): NextStep {
  if (f.needsConfirm) {
    return { kind: "confirm", title: "Confirm your email address", body: "We sent you a link. It opens your team, your results and your registrations.", action: null };
  }
  if (f.results) {
    const age = now.getTime() - f.results.publishedAt.getTime();
    if (age >= 0 && age < RESULTS_HEADLINE_DAYS * 24 * 60 * 60 * 1000) {
      return { kind: "results", title: "Results are out", body: `See how your team did at ${f.results.eventName}.`, action: { label: "See your results", href: lab(f.results.cohort) } };
    }
  }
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
    const { title, eventHref, registerUrl } = f.unregistered;
    return {
      kind: "register",
      title: `Register for ${title}`,
      body: "We do not hold a registration for your account. If you registered with another address, you are all set.",
      action: registerUrl ? { label: "Register", href: registerUrl, external: true } : { label: "See the event", href: eventHref },
      secondary: registerUrl ? { label: "See the event", href: eventHref } : undefined,
    };
  }
  if (f.missingProfile.length > 0) {
    return { kind: "profile", title: "Finish your profile", body: `Add ${f.missingProfile.join(" and ")} so people can put a face to your name.`, action: { label: "Finish it", href: "#profile" } };
  }
  return { kind: "share", title: "Share what you are building", body: "A half-finished project counts. Show it and ask for the help you need.", action: { label: "Share a project", href: "/showcase/submit" } };
}
