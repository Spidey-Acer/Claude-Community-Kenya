import Link from "next/link"

export interface MatrixColumn {
  label: string
  /** A shorter heading for narrow screens; `label` is still read out. */
  short?: string
  /** Heat of a filled cell. Left out, the cell is green by amount. */
  tone?: "calm" | "wait" | "fail"
}

export interface MatrixRow {
  label: string
  /** The list behind this row; every filled cell links to it. */
  href?: string
  cells: number[]
}

interface Props {
  label: string
  /** Heading above the row names: "Kind". */
  corner: string
  columns: MatrixColumn[]
  rows: MatrixRow[]
  empty?: string
}

/** Kinds in rows, bands in columns, a count in each cell. */
export function Matrix({ label, corner, columns, rows, empty = "Nothing to count yet." }: Props) {
  if (!rows.length) return <p className="adm-none">{empty}</p>
  const max = Math.max(0, ...rows.flatMap((r) => r.cells))
  return (
    <div className="adm-contain">
      <table className="adm-matrix" data-cols={columns.length} data-rows={rows.length}>
        <caption className="adm-sr">{label}</caption>
        <thead>
          <tr>
            <th scope="col">{corner}</th>
            {columns.map((c) => (
              <th key={c.label} scope="col">
                {c.short ? (
                  <>
                    <span className="adm-matrix-long">{c.label}</span>
                    <span className="adm-matrix-short" aria-hidden="true">{c.short}</span>
                    <span className="adm-sr adm-matrix-short">{c.label}</span>
                  </>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.cells.map((n, i) => {
                const column = columns[i]
                const amount = n && !column.tone ? Math.ceil((n / max) * 4) : undefined
                const body = <span className="adm-matrix-cell" data-heat={n ? column.tone : "none"} data-level={amount}>{n}</span>
                return (
                  <td key={column.label}>
                    {row.href && n ? (
                      <Link href={row.href} aria-label={`${row.label}, ${column.label}: ${n}`}>{body}</Link>
                    ) : (
                      body
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const AGES: MatrixColumn[] = [
  { label: "Under 1 week", short: "Under 1\u00a0wk", tone: "calm" },
  { label: "1 to 3 weeks", short: "1 to 3\u00a0wk", tone: "wait" },
  { label: "Over 3 weeks", short: "Over 3\u00a0wk", tone: "fail" },
]

/** What is waiting, by kind and age. `counts` comes from `ageCounts`. */
export function AgeMatrix({ label, rows, empty, corner = "Kind" }: { label: string; rows: { label: string; href: string; counts: number[] }[]; empty?: string; corner?: string }) {
  return <Matrix label={label} corner={corner} columns={AGES} rows={rows.map((r) => ({ label: r.label, href: r.href, cells: r.counts }))} empty={empty} />
}
