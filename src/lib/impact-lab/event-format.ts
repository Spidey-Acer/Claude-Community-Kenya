/**
 * How one cohort runs its night, where that differs from a team hackathon.
 *
 * The Impact Lab surfaces assume teams, a five-minute pitch for everyone and
 * a results page that shows every project. A solo night with up to 80 people
 * breaks all three: judges read short typed entries first, a shortlist
 * pitches for two minutes, and entries are personal. Those differences live
 * here as data, one row per cohort, so the shared screens carry no `if` on an
 * event name. Same posture as `submission-requirements.ts`: a cohort not
 * listed gets the default and behaves exactly as it did before.
 *
 * Pure and dependency-free: client components import it.
 */

export const SEASON_FINALE_COHORT = "impact-lab-season-finale-2026-12"

/** One step of the pitch, in the order it is given on stage. */
export interface PitchSegment {
  label: string
  seconds: number
}

/**
 * One typed answer on the short entry form. `field` is the existing
 * submission column it is stored in, so exports, judging and the admin
 * Submissions tab read a short entry with no schema change.
 */
export interface EntryQuestion {
  key: "story" | "fix" | "workflow" | "works"
  field: "problemTackled" | "pitch" | "claudeUsage" | "worksVsMocked"
  label: string
  hint: string
  /** Heading above the answer on the judge's screen. */
  heading: string
  /** Short on purpose: every judge reads every entry, so length is their time. */
  maxLength: number
}

/** The judges' reference sheet, for a night the built-in one does not describe. */
export interface JudgeBriefCopy {
  tonight: { time: string; what: string }[]
  howToScore: string[]
  bands: { range: string; meaning: string }[]
  panelRules: string[]
}

/** A link that shows the build is real. Stored in columns every submission already has. */
export interface EntryProof {
  key: "video" | "link" | "code" | "more"
  field: "videoUrl" | "demoUrl" | "repoUrl" | "slidesUrl"
  /** On the entry form. */
  label: string
  hint: string
  /** On the button other builders press to open it. */
  open: string
}

export interface ShortEntryFormat {
  questions: readonly EntryQuestion[]
  proofs: readonly EntryProof[]
  /** The one group every solo entry sits in, shown where a track would be. */
  groupLabel: string
}

/**
 * Builders choosing the winner among themselves on `/vote/<cohort>`.
 * `points[0]` goes to a first pick, and there are as many picks as points.
 */
export interface PeerVoteFormat {
  points: readonly number[]
  /** Large figure on the page and its emails. */
  mark: string
  title: string
  lead: string
}

export interface EventFormat {
  /** Set when builders enter on `/enter/<cohort>` with no account. */
  shortEntry: ShortEntryFormat | null
  /** Answers are for judges and organisers: never on a public page, never sent to an AI. */
  privateEntries: boolean
  /** How many pitch. Null means everyone does and there is no shortlist. */
  finalistCount: number | null
  pitchSeconds: number
  /** Adds up to `pitchSeconds`, or empty for a plain countdown. */
  pitchSegments: readonly PitchSegment[]
  brief: JudgeBriefCopy | null
  /** Set when this event's builders may vote. An organiser still has to open the vote. */
  peerVote: PeerVoteFormat | null
}

const DEFAULT_FORMAT: EventFormat = {
  shortEntry: null,
  privateEntries: false,
  finalistCount: null,
  pitchSeconds: 300,
  pitchSegments: [],
  brief: null,
  peerVote: null,
}

const SEASON_FINALE: EventFormat = {
  shortEntry: {
    groupLabel: "Solo builds",
    proofs: [
      {
        key: "video",
        field: "videoUrl",
        label: "A video of it working",
        hint: "A minute on your phone is enough. YouTube, TikTok or Drive all work. On Drive, let anyone with the link watch.",
        open: "Watch the video",
      },
      {
        key: "link",
        field: "demoUrl",
        label: "A live link",
        hint: "Where people can try it themselves.",
        open: "Open the build",
      },
      {
        key: "code",
        field: "repoUrl",
        label: "The code",
        hint: "GitHub or wherever it lives, if you are happy for people to see it.",
        open: "See the code",
      },
      {
        key: "more",
        field: "slidesUrl",
        label: "Anything else that shows it",
        hint: "Screenshots, slides or a post about it.",
        open: "See more",
      },
    ],
    questions: [
      {
        key: "story",
        field: "problemTackled",
        label: "Your story: what pain point have you been living with?",
        hint: "30 of 100. A good answer names one real pain of yours, when it bites and what it costs you.",
        heading: "The story",
        maxLength: 400,
      },
      {
        key: "fix",
        field: "pitch",
        label: "How does your build fix it, and how will it help you in 2027?",
        hint: "30 of 100. A good answer says what your build does about that pain and how you will use it in 2027.",
        heading: "How it fixes it in 2027",
        maxLength: 400,
      },
      {
        key: "workflow",
        field: "claudeUsage",
        label: "How did you build it with Claude?",
        hint: "25 of 100. A good answer says what you asked Claude for, what went wrong and how you got past it. The Free plan is fine.",
        heading: "How they built it with Claude",
        maxLength: 400,
      },
      {
        key: "works",
        field: "worksVsMocked",
        label: "What works right now?",
        hint: "15 of 100. A good answer says what a judge would see working now, and what is not working yet.",
        heading: "What works now",
        maxLength: 200,
      },
    ],
  },
  privateEntries: true,
  peerVote: {
    points: [3, 2, 1],
    mark: "2027",
    title: "You pick the winner.",
    lead: "We didn't get to the judging on the night, so the builders choose. Pick the three builds you would take into 2027.",
  },
  finalistCount: 15,
  pitchSeconds: 120,
  pitchSegments: [
    { label: "The pain", seconds: 20 },
    { label: "Live demo", seconds: 60 },
    { label: "How you built it", seconds: 30 },
    { label: "What changes in 2027", seconds: 10 },
  ],
  brief: {
    tonight: [
      {
        time: "When entries close",
        what: "Read and score every typed entry on your phone. About a minute each. Score them all before the shortlist is made, so nobody misses out because only one judge read them.",
      },
      {
        time: "Top 15",
        what: "The highest scores pitch, in a random order. Two minutes each: 20 seconds on the pain, a 60 second live demo, 30 seconds on how it was built, 10 seconds on what changes in 2027.",
      },
      {
        time: "After each pitch",
        what: "The person on stage opens on your screen by itself. Change your scores if the live demo changed your mind, then save.",
      },
      {
        time: "Before midnight",
        what: "The winner is announced. The room votes only if there is a tie at the top.",
      },
    ],
    howToScore: [
      "Each part is scored 1 to 5. A 1 means \"not shown\" and earns nothing; a 5 earns all of that part's points.",
      "Judge the story and the fit, not the size of the build. Someone who built their first small thing tonight can beat a polished app nobody needs.",
      "Being on the Free plan is never a mark against anyone.",
      "On a typed entry you cannot see it run. Score \"It works\" on what they say works now, then correct it if they pitch.",
    ],
    bands: [
      { range: "85 plus", meaning: "You could retell the story, and you believe they will use this in 2027." },
      { range: "60 to 84", meaning: "A real pain and a build that helps, with something still loose." },
      { range: "35 to 59", meaning: "One half is there: a good story with little built, or a build with no clear pain." },
      { range: "Below 35", meaning: "Hard to tell what the pain is or what was built." },
    ],
    panelRules: [
      "If you know someone well or helped them build, say so and skip their entry.",
      "Score on your own. Do not compare numbers until the winner is settled.",
      "Entries are personal. What you read stays with the judges and organisers.",
    ],
  },
}

const FORMAT_BY_COHORT: Readonly<Record<string, EventFormat>> = {
  [SEASON_FINALE_COHORT]: SEASON_FINALE,
}

/** The format for a cohort. Never throws: an unknown cohort gets the default. */
export function formatForCohort(cohort: string): EventFormat {
  return FORMAT_BY_COHORT[cohort] ?? DEFAULT_FORMAT
}

const NAIROBI_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Nairobi",
  hour: "numeric",
  minute: "2-digit",
})

/** "8:12 PM" in Nairobi, whatever the phone's clock is set to. */
export function nairobiTime(iso: string): string {
  // Some engines put a narrow no-break space before PM.
  return NAIROBI_TIME.format(new Date(iso)).replace(/\s/g, " ")
}

const NAIROBI_DAY = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Nairobi",
  weekday: "long",
  day: "numeric",
  month: "long",
})

/** "at 5 PM", or "on Thursday 31 December at 5 PM" when that is not today in Nairobi. */
export function nairobiWhen(iso: string, now = new Date()): string {
  const day = (date: Date) => NAIROBI_DAY.format(date).replace(",", "")
  const time = `at ${nairobiTime(iso).replace(":00", "")}`
  const then = day(new Date(iso))
  return then === day(now) ? time : `on ${then} ${time}`
}

/** `120` → "2:00". */
export function clockLabel(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/**
 * Which segment is running `elapsed` seconds in, or null when the pitch has
 * no segments or has ended.
 */
export function segmentAt(
  segments: readonly PitchSegment[],
  elapsed: number
): { index: number; remaining: number } | null {
  let end = 0
  for (const [index, segment] of segments.entries()) {
    end += segment.seconds
    if (elapsed < end) return { index, remaining: end - Math.max(0, elapsed) }
  }
  return null
}
