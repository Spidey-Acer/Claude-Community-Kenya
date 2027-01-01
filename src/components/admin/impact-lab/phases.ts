/**
 * The control room's sections, grouped by the phase of the night, plus the pure
 * rules for remembering the last one and counting what waits in each.
 */
import type { Tab } from "./tabUrl"

export type PhaseKey = "before" | "doors" | "build" | "judging" | "finals" | "after"

export const PHASES: { key: PhaseKey; label: string; tabs: { key: Tab; label: string }[] }[] = [
  {
    key: "before",
    label: "Before",
    tabs: [
      { key: "participants", label: "Participants" },
      { key: "events", label: "Events" },
      { key: "rubric", label: "Rubric" },
    ],
  },
  { key: "doors", label: "Doors", tabs: [{ key: "checkin", label: "Check-in" }] },
  {
    key: "build",
    label: "Build",
    tabs: [
      { key: "teams", label: "Teams" },
      { key: "matching", label: "Matching" },
      { key: "runs", label: "Runs" },
      { key: "submissions", label: "Submissions" },
    ],
  },
  {
    key: "judging",
    label: "Judging",
    tabs: [
      { key: "leaderboard", label: "Leaderboard" },
      { key: "judges", label: "Judges" },
    ],
  },
  {
    key: "finals",
    label: "Finals",
    tabs: [
      { key: "finals", label: "Shortlist" },
      { key: "vote", label: "Builders' vote" },
    ],
  },
  {
    key: "after",
    label: "After",
    tabs: [
      { key: "results", label: "Results" },
      { key: "cards", label: "Cards" },
    ],
  },
]

export function phaseOf(tab: Tab): PhaseKey {
  return PHASES.find((p) => p.tabs.some((t) => t.key === tab))?.key ?? "before"
}

export const LAST_TAB_KEY = "cck-impact-lab-tab"

/** The URL wins; without one, the tab last opened on this device; else the default. */
export function openingTab(fromUrl: string | null, remembered: string | null, parse: (v: string | null) => Tab): Tab {
  return parse(fromUrl ?? remembered)
}

export interface WaitingInput {
  participants: { checkedInAt: string | null }[] | null
  teamsWithoutSubmission: number | null
  teamsUnscored: number | null
}

/** A figure per phase only where something waits; unknown is never shown as zero. */
export function waitingByPhase(input: WaitingInput): Partial<Record<PhaseKey, number>> {
  const out: Partial<Record<PhaseKey, number>> = {}
  const notIn = input.participants?.filter((p) => !p.checkedInAt).length
  if (notIn) out.doors = notIn
  if (input.teamsWithoutSubmission) out.build = input.teamsWithoutSubmission
  if (input.teamsUnscored) out.judging = input.teamsUnscored
  return out
}
