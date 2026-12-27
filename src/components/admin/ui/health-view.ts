/** Site health as lamps and words. Pure. Error messages are never passed on. */
import type { JobHealth, SiteHealth } from "@/lib/ops/site-health"

export type Lamp = "fine" | "look" | "down" | "none"

const WORD: Record<Lamp, string> = { fine: "Fine", look: "Look at it", down: "Down", none: "Not run yet" }

const TIME = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

export interface Check {
  name: string
  lamp: Lamp
  word: string
  detail: string
}

const check = (name: string, lamp: Lamp, detail: string): Check => ({ name, lamp, word: WORD[lamp], detail })

function jobLamp({ lastRun, late }: JobHealth): Lamp {
  if (lastRun?.state === "failed" || lastRun?.state === "did not finish") return "down"
  if (late) return "look"
  return lastRun ? "fine" : "none"
}

const lengthOf = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 100) / 10} s` : `${Math.round(ms / 60_000)} min`)

export function healthView(health: SiteHealth) {
  const { database, migrations } = health
  const checks: Check[] = [
    database.reachable
      ? check("Database", "fine", `Answered in ${database.latencyMs} ms.`)
      : check("Database", "down", "It cannot be reached."),
  ]
  const times = health.jobs.map((j) =>
    j.lastRun?.finishedAt ? Date.parse(j.lastRun.finishedAt) - Date.parse(j.lastRun.startedAt) : null,
  )
  const longest = Math.max(0, ...times.map((t) => t ?? 0))
  const jobs = health.jobs.map((j, i) => {
    const lamp = jobLamp(j)
    const run = j.lastRun
    const ms = times[i]
    return {
      job: j.job,
      lamp,
      word: WORD[lamp],
      last: run ? TIME.format(new Date(run.startedAt)) : "No run",
      result: run ? (run.errorClass ? `${run.state}: ${run.errorClass}` : run.state) : j.late ? "late" : "",
      length: ms === null ? "" : lengthOf(ms),
      share: ms === null || !longest ? 0 : ms / longest,
    }
  })

  if (database.reachable) {
    const waiting = migrations?.waitingCount ?? 0
    const failed = migrations?.failedCount ?? 0
    checks.push(
      !migrations
        ? check("Database changes", "look", "Their status cannot be read.")
        : failed
          ? check("Database changes", "down", `${failed} stopped part way.`)
          : waiting
            ? check("Database changes", "look", `${waiting} waiting to be applied.`)
            : check("Database changes", "fine", "All applied."),
    )
    const bad = jobs.filter((j) => j.lamp === "down" || j.lamp === "look")
    checks.push(
      !jobs.length
        ? check("Scheduled jobs", "look", "The job history cannot be read.")
        : check(
            "Scheduled jobs",
            bad.some((j) => j.lamp === "down") ? "down" : bad.length ? "look" : "fine",
            bad.length ? `${bad.length} of ${jobs.length} need a look.` : `${jobs.length} scheduled.`,
          ),
    )
  }

  const none = health.jobs.length > 0 && health.jobs.every((j) => !j.lastRun)
  return {
    checks,
    jobs,
    note: none ? "No run recorded yet. The first is due tonight." : null,
    commit: health.version.commit?.slice(0, 7) ?? null,
  }
}
