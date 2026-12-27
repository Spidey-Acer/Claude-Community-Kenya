import { formatDate } from "@/lib/utils"
import { level, MONTH } from "./math"
import { Probe } from "./Probe"

interface Props {
  /** What the cells count: "Admin changes". */
  label: string
  /** From `pulseWeeks`: whole weeks, Monday first; `null` is a day still to come. */
  weeks: { day: string; n: number | null }[][]
  /** One, then many: ["change", "changes"]. */
  unit: [string, string]
}

const CELL = 14

/** Days as small cells, one hue by amount. */
export function PulseGrid({ label, weeks, unit }: Props) {
  const days = weeks.flat().filter((d): d is { day: string; n: number } => d.n !== null)
  const max = Math.max(0, ...days.map((d) => d.n))
  const total = days.reduce((sum, d) => sum + d.n, 0)
  const counted = (n: number) => `${n} ${n === 1 ? unit[0] : unit[1]}`
  const said = (d: { day: string; n: number }) => `${formatDate(d.day)}: ${counted(d.n)}`
  const today = days[days.length - 1]?.day
  const summary = total ? `${counted(total)} in ${weeks.length} weeks.` : `No ${unit[1]} in ${weeks.length} weeks.`

  return (
    <Probe idle={summary} className="adm-pulse">
      <div className="adm-pulse-months" style={{ maxWidth: weeks.length * 20 }} aria-hidden="true">
        {weeks.map((week, w) =>
          week[0].day.slice(8) <= "07" && w < weeks.length - 1 ? (
            <span key={week[0].day} style={{ left: `${(w / weeks.length) * 100}%` }}>{MONTH[Number(week[0].day.slice(5, 7)) - 1]}</span>
          ) : null,
        )}
      </div>
      <svg viewBox={`0 0 ${weeks.length * CELL} ${7 * CELL}`} style={{ maxWidth: weeks.length * 20 }} role="group" aria-label={`${label}: ${summary}`}>
        {weeks.map((week, w) => (
          <g key={week[0].day}>
            {week.map((d, i) =>
              d.n === null ? null : (
                <rect
                  key={d.day}
                  className="adm-cell"
                  data-level={level(d.n, max)}
                  data-r={said(d as { day: string; n: number })}
                  tabIndex={d.day === today ? 0 : -1}
                  role="img"
                  aria-label={said(d as { day: string; n: number })}
                  x={w * CELL + 1}
                  y={i * CELL + 1}
                  width={CELL - 2}
                  height={CELL - 2}
                  rx="2"
                />
              ),
            )}
          </g>
        ))}
      </svg>
    </Probe>
  )
}
