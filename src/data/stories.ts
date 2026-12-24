/** Public excerpts. A location identifies the event, never a person's home.
 * Group photos illustrate the event. Only a verified portrait can be named. */
const site = "https://www.claudekenya.org";
const march = "nairobi-claude-for-everyone-mn0m0sgm";
const buildDay = "nairobi-fable-51-build-day-mubldmlo";
const mombasa = "claude-for-everyone-mombasa-mvgeiejs";
const health = "impact-lab-health-nairobi-2026-11";

type Publication = {
  sample?: boolean;
  consent?: "pending" | "confirmed";
} & ({ source: `https://${string}` } | { consent: "confirmed"; source?: never; href: string });

type Credit = { name: string; role: string; context: string };
export type Story = Publication & Credit & {
  kind: "story";
  title: string;
  summary: string;
  quote: string;
  /** A published excerpt may be about someone other than its writer. */
  attribution?: string;
  album: string;
  frame: string;
};
export type Voice = Publication & Credit & { kind: "voice"; quote: string };
export type Profile = Publication & Credit & {
  kind: "profile";
  topic: string;
  /** A cover is an event scene unless a verified portrait is supplied. */
  cover: "workshop" | "firstMeetup" | "presentation";
};
export type Entry = Story | Voice | Profile;

// No query parameter, preview route or environment variable can enable samples.
export function publicEntries(entries: readonly Entry[]) {
  return entries.filter(entry => !entry.sample && entry.consent !== "pending" &&
    (entry.consent === "confirmed" || entry.source?.startsWith("https://")));
}

export function entryHref(entry: Entry) {
  if (!entry.source) return entry.href;
  const url = new URL(entry.source);
  return url.origin === site ? url.pathname + url.search + url.hash : entry.source;
}

export const community: readonly Entry[] = [
  {
    kind: "story", name: "Billy Mwangi", role: "Presenter", context: "Claude for Everyone · Nairobi",
    title: "Inside Billy’s Claude Code setup",
    summary: "Only 21 people made it through the rain. Billy opened his own configuration and showed the people who made it how he uses skills and connects tools.",
    quote: "The room was asking questions before he could finish typing.",
    attribution: "Peter Kibet, writing about Billy’s demo",
    album: march, frame: "03.webp",
    source: `${site}/blog/claude-for-everyone-nairobi-316-registered-rain-couldnx27t-stop-us-mn2oj4hf`,
  },
  {
    kind: "story", name: "Korir I. and the Fika team", role: "Builders", context: "Build Day · Nairobi",
    title: "When should I leave?",
    summary: "The Fika team designed a tool for the Nairobi commute. It even drafts a message when you’re running late.",
    quote: "Fika tells a Nairobi commuter when to leave",
    attribution: "Fika project pitch",
    album: buildDay, frame: "12.webp", source: `${site}/events/${buildDay}#results`,
  },
  {
    kind: "story", name: "Edwin M. and the Kambi Care team", role: "Builders", context: "Health Lab · Nairobi",
    title: "After the health camp",
    summary: "Kambi Care’s demo gave each referral an owner and a next step. The team used fictional records.",
    quote: "Staff get a daily action queue showing which referrals need attention.",
    attribution: "Kambi Care project notes",
    album: health, frame: "health-lab-collaboration.webp", source: `${site}/events/${health}#results`,
  },
  {
    kind: "story", name: "Peter Kibet and Billy Mwangi", role: "Hosts", context: "Claude for Everyone · Mombasa",
    title: "A workshop for people who don’t code",
    summary: "Peter and Billy invited people to try drafting, planning and working with their own documents.",
    quote: "Bring a laptop or phone and one real task you want help with.",
    attribution: "Workshop invitation",
    album: mombasa, frame: "04.webp", source: `${site}/events/${mombasa}`,
  },
  {
    kind: "voice", name: "Peter Kibet", role: "Recap author", context: "AI Mashinani 02",
    quote: "The people who show up to the small rooms are the ones who are ready when the big room opens.",
    source: `${site}/blog/ai-mashinani-02-started-at-a-table-of-fourteen-mtogi7qm`,
  },
  {
    kind: "voice", name: "Brian Mwai", role: "Showcase contributor", context: "SCRIBE",
    quote: "Or you finally start fresh and lose everything: the decisions, the dead ends, the half-finished task, the trap you hit at hour two.",
    source: `${site}/showcase/scribe-context-rot-monitor-auto-handoff-for-claude-code-ms5isjla`,
  },
  {
    kind: "voice", name: "Nigel M. and the Mizizi team", role: "Builders", context: "Build Day project pitch",
    quote: "Mizizi is a language-learning app that teaches Kenya's languages through daily lessons, pronunciation, and culture",
    source: `${site}/events/${buildDay}#results`,
  },
  {
    kind: "profile", name: "Peter Kibet", role: "Showcase contributor", context: "Showcase",
    topic: "Building the community website", cover: "firstMeetup",
    source: `${site}/showcase/claude-community-kenya-website-the-communitys-home-on-the-web-mtb9lxgw`,
  },
  {
    kind: "profile", name: "Brian Mwai", role: "Showcase contributor", context: "Showcase",
    topic: "Mapping a codebase with Codegraph", cover: "workshop",
    source: `${site}/showcase/codegraph-deterministic-codebase-mappings-for-llms-msbv3fr1`,
  },
];
