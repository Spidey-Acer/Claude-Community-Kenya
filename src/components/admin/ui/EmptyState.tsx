import type { ReactNode } from "react"
import { TriangleAlert } from "lucide-react"
import { Clawd } from "@/components/karibu/kit/Clawd"

export type EmptyKind = "empty" | "nomatch" | "failed"

interface Props {
  kind?: EmptyKind
  /** One plain sentence. */
  message: string
  action?: ReactNode
  onRetry?: () => void
}

export function EmptyState({ kind = "empty", message, action, onRetry }: Props) {
  return (
    <div className="adm-empty" role={kind === "failed" ? "alert" : "status"}>
      {kind === "failed" ? <TriangleAlert size={24} data-tone="fail" aria-hidden="true" /> : <Clawd />}
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="adm-btn" onClick={onRetry}>
          Try again
        </button>
      )}
      {action}
    </div>
  )
}
