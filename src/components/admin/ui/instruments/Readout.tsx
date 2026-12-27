import Link from "next/link"
import type { ReactNode } from "react"

interface Props {
  label: string
  value: number | string
  note?: string
  href?: string
  /** One instrument that suits the figure. */
  children?: ReactNode
}

/** The new stat tile: label, large figure, and an instrument under it. */
export function Readout({ label, value, note, href, children }: Props) {
  return (
    <div className="adm-readout">
      <p className="adm-readout-head">
        {href ? (
          <Link href={href} className="adm-readout-label adm-link">{label}</Link>
        ) : (
          <span className="adm-readout-label">{label}</span>
        )}
        <span className="adm-readout-figure">{value}</span>
      </p>
      {note && <p className="adm-readout-note">{note}</p>}
      {children}
    </div>
  )
}
