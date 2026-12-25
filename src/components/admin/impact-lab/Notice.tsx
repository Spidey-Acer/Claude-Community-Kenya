import type { ReactNode } from "react"
import { CircleCheck, CircleX, Info, Loader2, TriangleAlert } from "lucide-react"

const ICON = { go: CircleCheck, wait: TriangleAlert, fail: CircleX, info: Info } as const

/** A message that stays on the page: what failed, what waits, what to know. */
export function Notice({ tone, children }: { tone: keyof typeof ICON; children: ReactNode }) {
  const Icon = ICON[tone]
  return (
    <div role={tone === "fail" ? "alert" : "status"} className="lab-notice" data-tone={tone}>
      <Icon size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="p-8 text-center" role="status" aria-label={label}>
      <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
    </div>
  )
}
