import Link from "next/link"

/** A line through weekly counts. Nothing to draw means no line. */
export function Spark({ values, series }: { values: number[]; series?: "wait" }) {
  const max = Math.max(0, ...values)
  if (values.length < 2 || max === 0) return null
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${26 - (v / max) * 24}`).join(" ")
  return (
    <svg className="adm-spark" data-series={series} viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label={`Weekly: ${values.join(", ")}`}>
      <polyline points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

interface Props {
  label: string
  value: number
  note?: string
  href?: string
  weeks?: number[]
  /** Orange line: these are things that wait. */
  series?: "wait"
}

export function StatTile({ label, value, note, href, weeks, series }: Props) {
  const body = (
    <>
      <span className="adm-stat-label">{label}</span>
      <span className="adm-stat-figure">{value}</span>
      {note && <span className="adm-stat-note">{note}</span>}
      {weeks && <Spark values={weeks} series={series} />}
    </>
  )
  return href ? (
    <Link href={href} className="adm-stat">{body}</Link>
  ) : (
    <div className="adm-stat">{body}</div>
  )
}
