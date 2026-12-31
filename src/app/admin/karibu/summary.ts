import type { Stage } from "@/components/admin/ui/instruments/StageFlow"
import { eventDayEAT } from "@/lib/event-dates"
import { formatDate } from "@/lib/utils"

/** The first line of the screen, from the days that have sessions. */
export function headline(days: { day: string; started: number }[], now: Date): string {
  const last = days.map((d) => d.day).sort().at(-1)
  if (!last) return "No one has started the welcome questions yet."
  const today = eventDayEAT(now)
  if (last === today) {
    const n = days.find((d) => d.day === today)!.started
    return `${n} ${n === 1 ? "person has" : "people have"} started the welcome questions today.`
  }
  const quiet = (Date.parse(today) - Date.parse(last)) / 86_400_000
  return quiet >= 7
    ? `No one has started the welcome questions since ${formatDate(last)}.`
    : `The welcome questions were last started on ${formatDate(last)}.`
}

/** The top line: whether visitors get the questions at all. */
export function switchLine(enabled: boolean, pct: number, days: { day: string }[]): { on: boolean; text: string } {
  if (enabled && pct > 0) return { on: true, text: pct < 100 ? `On for ${pct}% of visitors` : "On" }
  const last = days.map((d) => d.day).sort().at(-1)
  return { on: false, text: `The welcome questions are switched off. ${last ? `Last used ${formatDate(last)}.` : "They have never been used."}` }
}

export function stages({ started, finished, skipped, joined }: { started: number; finished: number; skipped: number; joined: number }): Stage[] {
  const midway = started - finished - skipped
  const lost = [skipped > 0 && `${skipped} skipped`, midway > 0 && `${midway} left midway`].filter(Boolean).join(", ")
  return [
    { label: "Started", value: started },
    { label: "Finished", value: finished, gap: lost },
    { label: "Joined afterwards", value: joined, gap: finished > joined ? `${finished - joined} did not apply` : "" },
  ]
}

type Counted = { started: number; finished: number }

/** "4 May", or "4 May 2025" outside this year's run of weeks. */
const dayMonth = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long" })

/** Weeks, or months when the span is long and mostly empty: a flat line says nothing. */
export function trendRows(weeks: (Counted & { week: string })[], months: (Counted & { month: string })[], names: string[]) {
  const quiet = weeks.length > 12 && weeks.filter((w) => w.started === 0).length * 2 > weeks.length
  if (quiet) {
    return {
      by: "month" as const,
      rows: months.map((m) => {
        const name = names[Number(m.month.slice(5)) - 1]
        return { label: `${name} ${m.month.slice(0, 4)}`, axis: name, started: m.started, finished: m.finished }
      }),
    }
  }
  return {
    by: "week" as const,
    rows: weeks.map((w) => {
      const day = dayMonth.format(new Date(w.week))
      return { label: `Week of ${day}`, axis: day, started: w.started, finished: w.finished }
    }),
  }
}
