import Link from "next/link"
import { eventDayEAT, eventEnd, eventStart } from "@/lib/event-dates"
import { formatDate } from "@/lib/utils"
import { Countdown } from "./Countdown"
import { arcPath, DIAL, dialModel, polar, type DialEvent, type MarkState } from "./math"
import { Probe } from "./Probe"

interface Props {
  /** Events around now; the dial picks what falls on its year. */
  events: DialEvent[]
  now: Date
  /** `full`: month names and the countdown. `small`: a band's dial, 160px. */
  size?: "full" | "small"
  /** Guests loaded for the next event, and its capacity. No capacity, no inner ring. */
  capacity?: { guests: number; of: number } | null
  /** Where a mark leads. */
  hrefFor?: (id: string) => string
}

const SAID: Record<MarkState, string> = { done: "done", off: "called off", next: "next", later: "coming" }
const FINE = 72

export function Dial({ events, now, size = "full", capacity = null, hrefFor = (id) => `/admin/events/${id}` }: Props) {
  const full = size === "full"
  const model = dialModel(events, now)
  const next = model.marks.find((m) => m.id === model.nextId) ?? events.find((e) => e.id === model.nextId) ?? null
  const day = (date: Date) => formatDate(eventDayEAT(date))
  const span = model.mode === "year" ? "This year" : "Twelve months"
  const count = `${model.marks.length} ${model.marks.length === 1 ? "event" : "events"}`
  const summary = model.marks.length
    ? `${span}: ${count}. ${next ? `Next is ${next.title} on ${day(next.date)}.` : "Nothing is coming up."}`
    : "No events on this dial yet."
  // The full dial's next event is named under it already; a small one has to say it here.
  const idle = !model.marks.length
    ? "No events on this dial yet."
    : !next
      ? `${span}: ${count}. Nothing is coming up.`
      : full
        ? `${span}: ${count}. Point at a mark to read it.`
        : `Next: ${next.title} · ${day(next.date)} · ${next.city}`
  const start = next ? eventStart(next.date, next.time) : null
  const full_ = capacity && capacity.of > 0 ? Math.min(1, capacity.guests / capacity.of) : null

  return (
    <Probe idle={idle} openLabel="Open event" className={full ? "adm-dial" : "adm-dial adm-dial-small"}>
      <svg viewBox={full ? "-18 -18 436 436" : "24 24 352 352"} role="group" aria-label={summary}>
        <circle className="adm-dial-track" cx="200" cy="200" r={DIAL.ring} />
        {model.passed > 0.5 && <path className="adm-dial-passed" data-draw="" pathLength={1} d={arcPath(DIAL.ring, 0, model.passed)} />}
        {full &&
          Array.from({ length: FINE }, (_, i) => {
            const at = (i * 360) / FINE
            const a = polar(178, at)
            const b = polar(182, at)
            return <line key={i} className="adm-tick" data-past={at <= model.passed ? "" : undefined} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          })}
        <line className="adm-dial-today" x1={polar(DIAL.ring - 9, model.passed).x} y1={polar(DIAL.ring - 9, model.passed).y} x2={polar(DIAL.ring + 9, model.passed).x} y2={polar(DIAL.ring + 9, model.passed).y} />
        {model.months.map((month) => {
          const a = polar(full ? 174 : 160, month.from)
          const b = polar(full ? 185 : 170, month.from)
          const at = polar(199, month.mid)
          return (
            <g key={`${month.label}-${month.from}`} aria-hidden="true">
              <line className="adm-tick" data-strong="" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {full && <text className="adm-dial-month" x={at.x} y={at.y}>{month.label}</text>}
            </g>
          )
        })}
        <circle className="adm-dial-inner" cx="200" cy="200" r="101" />
        {full_ !== null && (
          <g role="img" aria-label={`${capacity!.guests} of ${capacity!.of} places taken for the next event`}>
            <circle className="adm-dial-capacity-track" cx="200" cy="200" r="93" />
            {full_ > 0 && <path className="adm-dial-capacity" data-draw="" pathLength={1} d={arcPath(93, 0, full_ * 360)} />}
          </g>
        )}
        {model.marks.map((mark) => (
          <Link
            key={mark.id}
            href={hrefFor(mark.id)}
            className="adm-mark"
            data-state={mark.state}
            data-r={`${mark.title} · ${day(mark.date)} · ${mark.city} · ${SAID[mark.state]}`}
            data-href={hrefFor(mark.id)}
            aria-label={`${mark.title}, ${day(mark.date)}, ${mark.city}, ${SAID[mark.state]}`}
          >
            {mark.state === "next" && <circle className="adm-mark-halo" cx={mark.x} cy={mark.y} r="13" />}
            <circle className="adm-mark-dot" cx={mark.x} cy={mark.y} r={DIAL.mark} />
          </Link>
        ))}
        {full && next && start ? (
          <Countdown startsAt={start.at.getTime()} endsAt={eventEnd(next.date, next.time)?.getTime() ?? 0} timed={start.timed} now={now.getTime()} />
        ) : (
          <g className="adm-core">
            <text x="200" y="208" className="adm-core-big">{model.marks.length}</text>
            <text x="200" y="244" className="adm-core-unit">{model.marks.length === 1 ? "event" : "events"}</text>
          </g>
        )}
      </svg>
    </Probe>
  )
}
