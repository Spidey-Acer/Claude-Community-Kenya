/**
 * What a member reads about a solo night (a cohort whose format has
 * `shortEntry`), on the dashboard card and the Impact Lab panel. Nothing here
 * may promise teams or matching: there are none.
 */

/** `before`/`open`/`closed` follow the entry window; `published` overrides all three. */
export type SoloStage = "before" | "open" | "closed" | "published";

export interface SoloState {
  cohort: string;
  stage: SoloStage;
  /** This account has a registration for the event. */
  registered: boolean;
  /** This account's entry has been saved. */
  entered: boolean;
  /** Address not confirmed: nothing about this account is looked up or claimed. */
  unverified?: boolean;
}

export interface SoloCopy {
  eyebrow: string;
  title: string;
  description: string;
  action: { label: string; href: string } | null;
}

export const BRING = "Bring a charged laptop and charger, your phone, and one real problem from your own life or work.";

export function soloCopy({ cohort, stage, registered, entered, unverified }: SoloState): SoloCopy {
  const eyebrow = "Impact Lab solo build";
  const slug = encodeURIComponent(cohort);

  if (unverified) {
    return {
      eyebrow,
      title: "Confirm your email first",
      description: "We sent you a link. Once you confirm, your entry and results show here.",
      action: stage === "open" ? { label: "Open the entry page", href: `/enter/${slug}` } : null,
    };
  }
  if (stage === "published") {
    return {
      eyebrow,
      title: "Results are in",
      description: entered ? "See how your entry did." : "See who won.",
      action: { label: "See the results", href: `/dashboard/impact-lab?cohort=${slug}` },
    };
  }
  if (stage === "closed") {
    return {
      eyebrow,
      title: entered ? "Your entry is in" : "Entries are closed",
      description: entered
        ? "Entries are closed. Results appear here once they are published."
        : "There is no entry from this account. Results appear here once they are published.",
      action: null,
    };
  }
  if (stage === "before") {
    return { eyebrow, title: "A solo build: you enter on your own", description: BRING, action: null };
  }

  const href = `/enter/${slug}`;
  if (entered) {
    return {
      eyebrow,
      title: "Your entry is in",
      description: "You can change it until entries close. On another phone or laptop you need your edit code.",
      action: { label: "Open your entry", href },
    };
  }
  return {
    eyebrow,
    title: registered ? "You are registered for a solo build" : "A solo build: enter on your own",
    description: `Type up what you built on the entry page, with your name, email and the event code shown in the room. ${BRING}`,
    action: { label: "Open the entry page", href },
  };
}
