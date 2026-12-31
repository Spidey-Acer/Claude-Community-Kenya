import { niceTicks } from "./math"
import { Probe } from "./Probe"

export interface TrendPoint {
  /** "May 2026", "Week of 11 May". */
  label: string
  value: number
  /** A shorter name for the ends of the axis. */
  axis?: string
  /** Added to the readout: "2 new". */
  note?: string
}

interface Props {
  /** What is counted: "Members by month". */
  label: string
  points: TrendPoint[]
  /** After a figure in the readout: "members". */
  unit: string
  /** The series colour, in the palette's fixed order. */
  series?: 1 | 2 | 3
  /** Said instead of an empty chart. */
  empty?: string
}

const W = 1000
const H = 100

/** A line with a soft fill over a real axis; the pointer, arrows or a finger read each point. */
export function AreaTrend({ label, points, unit, series = 1, empty = "Nothing in this period." }: Props) {
  const max = Math.max(0, ...points.map((p) => p.value))
  if (!points.length || max === 0) return <p className="adm-none">{empty}</p>

  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1]
  const step = W / Math.max(1, points.length - 1)
  const x = (i: number) => (points.length === 1 ? W / 2 : i * step)
  const y = (v: number) => H - (v / top) * H
  const line = points.map((p, i) => `${i ? "L" : "M"} ${x(i)} ${y(p.value)}`).join(" ")
  const said = (p: TrendPoint) => `${p.label}: ${p.value} ${unit}${p.note ? ` · ${p.note}` : ""}`
  const last = points[points.length - 1]

  return (
    <Probe idle={said(last)} className="adm-trend">
      <div className="adm-trend-grid" data-series={series}>
        <ol className="adm-trend-y" aria-hidden="true">
          {ticks.map((t) => (
            <li key={t} style={{ bottom: `${(t / top) * 100}%` }}>{t}</li>
          ))}
        </ol>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="group" aria-label={`${label}, ${points[0].label} to ${last.label}. Latest ${last.value} ${unit}, highest ${max}.`}>
          {ticks.map((t) => (
            <line key={t} className="adm-trend-rule" x1="0" x2={W} y1={y(t)} y2={y(t)} />
          ))}
          <g data-draw="wipe">
            <path className="adm-trend-fill" d={`${line} L ${x(points.length - 1)} ${H} L ${x(0)} ${H} Z`} />
            <path className="adm-trend-line" d={line} />
          </g>
          <path className="adm-trend-end" d={`M ${x(points.length - 1)} ${y(last.value)} h 0.01`} />
          {points.map((p, i) => (
            <g key={p.label} className="adm-point" data-r={said(p)} tabIndex={i === points.length - 1 ? 0 : -1} role="img" aria-label={said(p)}>
              <rect x={x(i) - step / 2} y="0" width={step} height={H} />
              <line className="adm-cross" x1={x(i)} x2={x(i)} y1="0" y2={H} />
              <path className="adm-cross adm-cross-dot" d={`M ${x(i)} ${y(p.value)} h 0.01`} />
            </g>
          ))}
        </svg>
        <p className="adm-trend-x" aria-hidden="true">
          {(points.length <= 8 && points.every((p) => (p.axis ?? p.label).length <= 6) ? points : [points[0], last]).map((p) => (
            <span key={p.label}>{p.axis ?? p.label}</span>
          ))}
        </p>
      </div>
      {points.length > 5 && (
        <table className="adm-sr">
          <caption>{label}</caption>
          <tbody>
            {points.map((p) => (
              <tr key={p.label}>
                <th scope="row">{p.label}</th>
                <td>{p.value} {unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Probe>
  )
}
