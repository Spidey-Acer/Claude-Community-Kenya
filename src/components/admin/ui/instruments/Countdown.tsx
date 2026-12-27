"use client"

import { useEffect, useState } from "react"
import { countdown } from "./math"

interface Props {
  startsAt: number
  endsAt: number
  /** False when the event names no readable start time. */
  timed: boolean
  /** The server's clock, so the first frame matches it. */
  now: number
}

const two = (n: number) => String(n).padStart(2, "0")

/** The dial's core: days, hours, minutes, seconds to the start; "Now" while it runs. SVG only. */
export function Countdown({ startsAt, endsAt, timed, now }: Props) {
  const [at, setAt] = useState(now)
  useEffect(() => {
    const tick = () => setAt(Date.now())
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  if (at >= startsAt) {
    return (
      <g className="adm-core" data-state="now">
        <text x="200" y="208" className="adm-core-big">{at >= endsAt ? "Ended" : timed ? "Now" : "Today"}</text>
        <text x="200" y="240" className="adm-core-unit">{at >= endsAt ? "reload for the next" : "it is on"}</text>
      </g>
    )
  }
  const { d, h, m, s } = countdown(startsAt - at)
  const clock = `${two(h)}:${two(m)}:${two(s)}`
  return (
    <g className="adm-core" role="timer" aria-label={`${d} days ${h} hours ${m} minutes to the start`}>
      {d > 0 ? (
        <>
          <text x="200" y="196" className="adm-core-big">{d}</text>
          <text x="200" y="220" className="adm-core-unit">{d === 1 ? "day" : "days"}</text>
          <text x="200" y="254" className="adm-core-clock" suppressHydrationWarning>{clock}</text>
        </>
      ) : (
        <>
          <text x="200" y="208" className="adm-core-clock" data-only="" suppressHydrationWarning>{clock}</text>
          <text x="200" y="240" className="adm-core-unit">to the start</text>
        </>
      )}
    </g>
  )
}
