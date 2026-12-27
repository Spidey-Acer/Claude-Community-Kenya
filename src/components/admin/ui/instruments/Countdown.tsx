"use client"

import { useEffect, useState } from "react"
import { coreRings, polar } from "./math"

interface Props {
  startsAt: number
  endsAt: number
  /** False when the event names no readable start time. */
  timed: boolean
  /** The start date in words, shown when it is more than 30 days away. */
  date: string
  /** The server's clock, so the first frame matches it. */
  now: number
}

const two = (n: number) => String(n).padStart(2, "0")

/** One ring of ticks, the first `lit` of them on. */
function Ring({ name, of, lit, from, to }: { name: string; of: number; lit: number; from: number; to: number }) {
  return (
    <g className="adm-ring" data-ring={name} aria-hidden="true">
      {Array.from({ length: of }, (_, i) => {
        const a = polar(from, ((i + 0.5) * 360) / of)
        const b = polar(to, ((i + 0.5) * 360) / of)
        return <line key={i} data-lit-tick={i < lit ? "" : undefined} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      })}
    </g>
  )
}

/**
 * The dial's core: hours, minutes and seconds as rings, days in the middle.
 * It counts to the start, and while the event runs, to its end. SVG only.
 */
export function Countdown({ startsAt, endsAt, timed, date, now }: Props) {
  const [at, setAt] = useState(now)
  useEffect(() => {
    const tick = () => setAt(Date.now())
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  const running = at >= startsAt && at < endsAt
  const ended = at >= endsAt
  const { days, hours, minutes, seconds, far } = coreRings((running ? endsAt : startsAt) - at)
  const clock = `${two(hours)}:${two(minutes)}:${two(seconds)}`
  const big = ended ? "Ended" : running ? (timed ? "Now" : "Today") : days > 0 ? String(days) : clock
  const unit = ended ? "reload for the next" : running ? "left" : days > 0 ? (days === 1 ? "day" : "days") : "to the start"
  const under = ended ? "" : running ? clock : far ? date : days > 0 ? clock : ""

  return (
    <g
      className="adm-core"
      data-state={running ? "now" : undefined}
      role="timer"
      aria-label={ended ? "Ended" : `${days} days ${hours} hours ${minutes} minutes ${running ? "left" : "to the start"}`}
    >
      <Ring name="hours" of={24} lit={ended ? 0 : hours} from={66} to={75} />
      {!far && (
        <>
          <Ring name="minutes" of={60} lit={ended ? 0 : minutes} from={80} to={87} />
          <Ring name="seconds" of={60} lit={ended ? 0 : seconds} from={91} to={97} />
        </>
      )}
      <text x="200" y={far ? 192 : 197} className="adm-core-big" data-long={big.length > 3 ? "" : undefined} suppressHydrationWarning>{big}</text>
      <text x="200" y={far ? 212 : 220} className="adm-core-unit">{unit}</text>
      {under && <text x="200" y={far ? 232 : 240} className="adm-core-clock" suppressHydrationWarning>{under}</text>}
    </g>
  )
}
