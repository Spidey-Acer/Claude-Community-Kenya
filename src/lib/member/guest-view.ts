/**
 * What an accepted guest reads about the night, in each state. Pure and safe to
 * run in the browser: the server renders it once, the phone re-runs it as the
 * clock moves and when it finds an unsent draft. No time is assumed; a missing
 * opening or closing time is simply not mentioned.
 */
import type { SoloStage } from "@/components/member/solo-event-copy";
import type { GuestStatus } from "@/lib/guest/guest-status";

export type GuestState = "confirm-email" | "before" | "open" | "saved" | "sent" | "closed" | "published" | "not-listed";

export interface GuestFacts {
  status: GuestStatus;
  cohort: string;
  /** From the event and its closing time, as the server saw them. */
  stage: SoloStage;
  /** The server holds an entry for this account. */
  sent: boolean;
  /** This phone holds typed answers that have not been sent. */
  saved: boolean;
  opensAt: string | null;
  closesAt: string | null;
  cardOpen: boolean;
}

export interface GuestCard {
  title: string;
  body: string;
  action: { label: string; href: string } | null;
}

export interface GuestView {
  state: GuestState;
  next: GuestCard;
  entry: GuestCard;
  warning: { urgent: boolean; text: string } | null;
}

export const CARD_PATH = "/dashboard/card";
export const CONFIRM_PATH = `/verify-email?callbackUrl=${CARD_PATH}`;
export const NOT_LISTED =
  "We do not hold a registration for your account. If you used another email on Luma, sign up with that one.";

const ZONE = "Africa/Nairobi";
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: ZONE });
const CLOCK = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: ZONE });

/** "Thu 31 Dec, 8:30 PM" in Nairobi. */
export const nightTime = (iso: string) => {
  const date = new Date(iso);
  // Some engines put a narrow no-break space before AM and PM.
  return `${DAY.format(date).replace(",", "")}, ${CLOCK.format(date).replace(/\s/g, " ")}`;
};

export function guestState(f: GuestFacts, now: Date): GuestState {
  if (f.status !== "guest") return f.status;
  if (f.stage === "published" || f.stage === "closed" || f.stage === "before") return f.stage;
  if (f.closesAt && now >= new Date(f.closesAt)) return "closed";
  if (f.opensAt && now < new Date(f.opensAt)) return "before";
  return f.sent ? "sent" : f.saved ? "saved" : "open";
}

function timeLeft(closes: string, now: Date): string {
  const minutes = Math.ceil((new Date(closes).getTime() - now.getTime()) / 60_000);
  if (minutes >= 24 * 60) return `${Math.floor(minutes / (24 * 60))} days`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${minutes} min`;
}

function warningFor(state: GuestState, f: GuestFacts, now: Date): GuestView["warning"] {
  if (!f.closesAt || !(state === "open" || state === "saved" || state === "sent")) return null;
  const minutes = Math.ceil((new Date(f.closesAt).getTime() - now.getTime()) / 60_000);
  if (minutes > 30 || minutes <= 0) return null;
  const urgent = minutes <= 10;
  const left = `${minutes} ${minutes === 1 ? "minute" : "minutes"} left.`;
  const what =
    state !== "sent" || f.saved
      ? `Send your ${state === "sent" ? "changes" : "entry"} ${urgent ? "now" : "soon"}.`
      : "Your entry is in.";
  return { urgent, text: `${left} ${what}` };
}

export function guestView(f: GuestFacts, now: Date): GuestView {
  const state = guestState(f, now);
  const enter = `/enter/${encodeURIComponent(f.cohort)}`;
  const view = (next: GuestCard, entry: GuestCard = next): GuestView => ({
    state,
    next,
    entry,
    warning: warningFor(state, f, now),
  });
  const card = (title: string, body: string, label?: string, href: string = enter): GuestCard => ({
    title,
    body,
    action: label ? { label, href } : null,
  });
  const closes = f.closesAt ? `Closes ${nightTime(f.closesAt)}.` : "";

  if (state === "not-listed") return view(card("Your card", NOT_LISTED));
  if (state === "confirm-email") {
    const open = f.stage === "open" && (!f.closesAt || now < new Date(f.closesAt));
    return view(
      card(
        "Confirm your email first",
        "Open the email we sent you and tap the link. Your card and your entry show here after that.",
        "Confirm your email",
        CONFIRM_PATH,
      ),
      card("Your entry", "Confirm your email to see it here.", open ? "Open the entry page" : undefined),
    );
  }
  if (state === "published") {
    const results = card("Results are out", "See how the night went.", "See the results", `/dashboard/impact-lab?cohort=${encodeURIComponent(f.cohort)}`);
    return view(results);
  }
  if (state === "closed") {
    if (f.sent) return view(card("Your entry is in", "Entries are closed. Results show here once they are published.", "Read my entry"));
    return view(
      card(
        "Entries are closed",
        f.saved
          ? "What you typed is still on this phone but was not sent. Ask an organiser."
          : "No entry was sent from this account.",
      ),
    );
  }
  if (state === "before") {
    // The questions can be read early only where an opening time holds back sending.
    const readable = f.stage === "open" && f.opensAt !== null;
    const entry = card(
      "Not open yet",
      f.opensAt ? `Entries open ${nightTime(f.opensAt)}.` : "The opening time will show here.",
      readable ? "Read the questions" : undefined,
    );
    const next = f.cardOpen
      ? card("Make your card", "Tell people you are coming. Your photo stays on your phone.", "Make my card", CARD_PATH)
      : card("Get ready to build", "Charge your laptop and phone, and pick one real problem to work on.");
    return view(next, entry);
  }
  if (state === "open") {
    return view(
      card("Send in your entry", `Build, then type up what you made. ${closes}`.trim(), "Start your entry"),
      card(
        f.closesAt ? `Open, ${timeLeft(f.closesAt, now)} left` : "Open now",
        `${closes} Your typing is saved on this phone as you go.`.trim(),
        "Open the entry form",
      ),
    );
  }
  if (state === "saved") {
    return view(
      card("Finish and send your entry", `It is not sent yet. ${closes}`.trim(), "Finish and send"),
      card("Saved, not sent", "It is saved on this phone only. Send it so the judges can read it.", "Finish and send"),
    );
  }
  const unsent = f.saved ? "You have changes on this phone that are not sent yet. " : "";
  return view(
    card("Your entry is in", `${unsent}You can change it until entries close. ${closes}`.trim(), "Open your entry"),
    card("Sent", `${unsent}You can change it until entries close.`, "Open your entry"),
  );
}

/** True when the entry form's saved draft holds an answer, not just who is typing. */
export function hasDraft(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const draft: unknown = JSON.parse(raw);
    if (!draft || typeof draft !== "object") return false;
    return Object.entries(draft).some(
      ([key, value]) => !["name", "email", "eventCode", "editCode", "savedAt"].includes(key) && typeof value === "string" && value.trim() !== "",
    );
  } catch {
    return false;
  }
}
