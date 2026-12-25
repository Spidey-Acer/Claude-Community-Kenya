"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, X } from "lucide-react"
import { DeleteButton } from "./DeleteButton"
import { adminSend } from "./content/api"

interface CommunityActionsProps {
  id: string
  title: string
  currentStatus: string
}

export function CommunityActions({ id, title, currentStatus }: CommunityActionsProps) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function setStatus(status: string) {
    setError(undefined)
    setBusy(true)
    try {
      await adminSend(`/api/admin/community/${id}`, "PATCH", { status })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {currentStatus !== "APPROVED" && (
        <button type="button" className="adm-btn" data-variant="primary" disabled={busy} onClick={() => setStatus("APPROVED")}>
          <Check size={16} aria-hidden="true" />
          Approve
        </button>
      )}
      {currentStatus !== "REJECTED" && (
        <button type="button" className="adm-btn" data-variant="danger" disabled={busy} onClick={() => setStatus("REJECTED")}>
          <X size={16} aria-hidden="true" />
          Reject
        </button>
      )}
      <DeleteButton url={`/api/admin/community/${id}`} then="/admin/community" label="Delete" title={`Delete "${title}"?`} description="The submission is removed. This cannot be undone." goesWith={["Its comments"]} />
      {error && <p role="alert" data-tone="fail" className="w-full">{error}</p>}
    </div>
  )
}
