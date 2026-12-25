import type { ReactNode } from "react"

/** Key facts beside the record's content; stacked below 1024px. */
export function RecordLayout({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <div className="adm-record">
      <aside>{summary}</aside>
      <div>{children}</div>
    </div>
  )
}
