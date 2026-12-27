import Link from "next/link"

export interface Bar {
  label: string
  value: number
  href?: string
}

interface Props {
  /** What is ranked: "Photos per event". */
  label: string
  rows: Bar[]
  series?: 1 | 2 | 3
  /** Show only the biggest this many. */
  top?: number
  empty?: string
}

/** Ranked horizontal bars, the value at the end of each. */
export function BarRows({ label, rows, series = 1, top, empty = "Nothing to count yet." }: Props) {
  const ranked = [...rows].sort((a, b) => b.value - a.value).slice(0, top)
  const max = Math.max(0, ...ranked.map((r) => r.value))
  if (!ranked.length) return <p className="adm-none">{empty}</p>
  return (
    <ul className="adm-bars" data-series={series} aria-label={label}>
      {ranked.map((row) => {
        const body = (
          <>
            <span className="adm-bar-label">{row.label}</span>
            <span className="adm-bar-value">{row.value}</span>
            <span className="adm-bar-track" aria-hidden="true">
              {row.value > 0 && <span style={{ width: `${(row.value / max) * 100}%` }} />}
            </span>
          </>
        )
        return (
          <li key={row.label}>
            {row.href ? <Link href={row.href}>{body}</Link> : <span>{body}</span>}
          </li>
        )
      })}
    </ul>
  )
}
