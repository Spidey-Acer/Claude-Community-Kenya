import { Children, type ReactNode } from "react"
import { DashboardFailed } from "./DashboardFailed"
import { Panel } from "./Panel"
import "./band.css"

/**
 * The instrument band under a list page's header: one row of at most three
 * instruments on a desktop, one swipeable row on a phone.
 */
export function Band({ label, children }: { label: string; children: ReactNode }) {
  const items = Children.toArray(children).slice(0, 3)
  if (!items.length) return null
  return (
    // Focusable so the arrow keys can scroll it where it swipes.
    <div className="adm-band" role="group" aria-label={label} tabIndex={0}>
      {items}
    </div>
  )
}

interface ItemProps {
  title: string
  /** Twice the width of its neighbours on a desktop. */
  wide?: boolean
  /** What did not load, "The city counts". Set only when the query failed. */
  failed?: string
  /** Said instead of the instrument when there is too little to draw: see `sparse`. */
  sparse?: string | null
  children?: ReactNode
}

export function BandItem({ title, wide, failed, sparse, children }: ItemProps) {
  return (
    <div className="adm-band-item" data-wide={wide ? "" : undefined}>
      <Panel title={title}>
        {failed ? <DashboardFailed what={failed} /> : sparse ? <p className="adm-none">{sparse}</p> : children}
      </Panel>
    </div>
  )
}
