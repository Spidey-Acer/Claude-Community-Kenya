import { arcPath, polar } from "./math"

interface Props {
  /** What the ring measures, in sentence case: "Finished". */
  label: string
  value: number
  /** The real maximum. Without one this part may not be used. */
  max: number
}

/** One arc against a real maximum: ticks outside, the figure inside, "x of y" below. */
export function RingGauge({ label, value, max }: Props) {
  const share = max > 0 ? Math.min(1, value / max) : 0
  const said = max > 0 ? `${value} of ${max}` : "Nothing to count yet"
  return (
    <figure className="adm-gauge">
      <svg viewBox="0 0 120 120" role="img" aria-label={`${label}: ${said}`}>
        {Array.from({ length: 40 }, (_, i) => {
          const at = i * 9
          const a = polar(53, at, 60)
          const b = polar(58, at, 60)
          return <line key={i} className="adm-tick" data-past={at < share * 360 ? "" : undefined} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        })}
        <circle className="adm-gauge-track" cx="60" cy="60" r="45" />
        {share > 0 && <path className="adm-gauge-arc" data-draw="" pathLength={1} d={arcPath(45, 0, share * 360, 60)} />}
        <text className="adm-gauge-figure" x="60" y="61">{max > 0 ? `${Math.round(share * 100)}%` : "0"}</text>
      </svg>
      <figcaption>
        <strong>{said}</strong>
        <span>{label}</span>
      </figcaption>
    </figure>
  )
}
