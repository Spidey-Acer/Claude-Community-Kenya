"use client"

import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Panel } from "@/components/admin/ui/Panel"

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="adm-content">
      <Panel title="Error">
        <EmptyState
          kind="failed"
          message={error.message || "Something went wrong."}
          onRetry={reset}
          action={error.digest && <p className="adm-row-sub">Reference {error.digest}</p>}
        />
      </Panel>
    </div>
  )
}
