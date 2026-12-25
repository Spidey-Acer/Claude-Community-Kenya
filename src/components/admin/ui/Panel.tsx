import type { ReactNode } from "react"

/** The one panel shape: hairline, corner marks, title set into the top edge. */
export function Panel({ title, flush, children }: { title: string; flush?: boolean; children: ReactNode }) {
  return (
    <section className="adm-panel" aria-label={title}>
      <h2 className="adm-panel-title">{title}</h2>
      <div className={flush ? "adm-panel-flush" : "adm-panel-body"}>{children}</div>
    </section>
  )
}
