/** The walk-through's steps and rules. No React and no DOM, so it can be tested as it is. */
import { clockLabel, weekdayLabel } from "@/components/member/dates"
import type { SoloStage } from "@/components/member/solo-event-copy"
import { guestState } from "@/lib/member/guest-view"

export type RedioPose = "hello" | "talk" | "point" | "goodbye"

export interface TourStep {
  id: "welcome" | "community" | "card" | "entry" | "resources" | "bye"
  pose: RedioPose
  title: string
  text: string
  /** The dashboard section to show, by its accessible name. */
  section?: string
}

export interface TourInfo {
  firstName: string
  /** `YYYY-MM-DD` */
  eventDate: string
  stage: SoloStage
  sent: boolean
  opensAt: string | null
  closesAt: string | null
  now: Date
}

/** The entry step follows the same state the dashboard shows. */
function entryLine(info: TourInfo): string {
  const state = guestState({ ...info, status: "guest", cohort: "", saved: false, cardOpen: false }, info.now)
  if (state === "closed" || state === "published") return "Entries are closed. You can still read yours here."
  if (state !== "before") return "The form is open now."
  return info.opensAt ? `The form opens at ${clockLabel(new Date(info.opensAt))} on ${weekdayLabel(new Date(info.opensAt))}.` : "This is where you send your project."
}

/** All six, less any whose section is not on the page. */
export function tourSteps(info: TourInfo, hasSection: (name: string) => boolean): TourStep[] {
  const day = new Date(`${info.eventDate}T12:00:00+03:00`)
  const see = Number.isNaN(day.getTime()) ? "See you soon" : `See you ${weekdayLabel(day)}`
  const steps: TourStep[] = [
    { id: "welcome", pose: "hello", title: `Karibu, ${info.firstName}`, text: "I'm Redio. Give me a minute and I'll show you around." },
    { id: "community", pose: "talk", title: "Who we are", text: "Claude is an AI assistant made by Anthropic. We are an independent community of people in Kenya who build with it." },
    { id: "card", pose: "point", section: "Your card", title: "Your card", text: "Your \"I'm attending\" card lives here. Your photo stays on your phone." },
    { id: "entry", pose: "point", section: "Your entry", title: "Your entry", text: entryLine(info) },
    { id: "resources", pose: "point", section: "Help for your build", title: "Help for your build", text: "Stuck or just curious? Start with these." },
    { id: "bye", pose: "goodbye", title: see, text: "That's the tour. \"Show me around\" plays it again." },
  ]
  return steps.filter((s) => !s.section || hasSection(s.section))
}

type Store = Pick<Storage, "getItem" | "setItem">

/** True once per person and device. A device that cannot remember is never interrupted. */
export function claimAutoStart(storage: () => Store, userKey: string): boolean {
  try {
    const store = storage()
    const key = `cck.tour.${userKey}`
    if (store.getItem(key)) return false
    store.setItem(key, "1")
    return true
  } catch {
    return false
  }
}

export const scrollBehaviour = (reducedMotion: boolean): ScrollBehavior => (reducedMotion ? "auto" : "smooth")
