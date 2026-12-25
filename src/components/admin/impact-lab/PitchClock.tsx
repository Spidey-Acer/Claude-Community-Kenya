"use client"

import { useEffect, useState } from "react"
import { clockLabel } from "@/lib/impact-lab/event-format"

interface Timer {
  startedAt: string
  seconds: number
  serverNow: string
}

/**
 * The room's pitch countdown, large enough to read from across a table. It only
 * reads the shared clock the judges' screens read, so a start from any phone
 * shows here too.
 */
export function PitchClock({ cohort, seconds }: { cohort: string; seconds: number }) {
  const [timer, setTimer] = useState<(Timer & { offset: number }) | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let live = true
    async function read() {
      try {
        const res = await fetch(`/api/impact-lab/pitch-timer?cohort=${encodeURIComponent(cohort)}`)
        const json = await res.json()
        if (!live || !res.ok || !json.success) return
        const next = json.timer as Timer | null
        setTimer(next && { ...next, offset: Date.parse(next.serverNow) - Date.now() })
      } catch {
        // A missed read is silent; the next one is two seconds away.
      }
    }
    void read()
    const poll = setInterval(() => void read(), 2000)
    const tick = setInterval(() => setNow(Date.now()), 250)
    return () => {
      live = false
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [cohort])

  const left = timer
    ? Math.max(0, Math.ceil((Date.parse(timer.startedAt) + timer.seconds * 1000 - now - timer.offset) / 1000))
    : null
  const tone = left === null ? "done" : left <= 10 ? "fail" : left <= 60 ? "wait" : "go"

  return (
    <div>
      <p className="lab-clock" role="timer" data-tone={tone}>
        {left === 0 ? "Time" : clockLabel(left ?? seconds)}
      </p>
      <p className="lab-note">
        {left === null ? "Clock not running" : left === 0 ? "Time is up" : "Running on the judges' screens"}
      </p>
    </div>
  )
}
