"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, X } from "lucide-react"
import { adminSend } from "./content/api"

interface CommentActionsProps {
  commentId: string
  submissionId: string
  currentStatus: string
}

export function CommentActions({ commentId, submissionId, currentStatus }: CommentActionsProps) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function setStatus(status: string) {
    setError(undefined)
    setBusy(true)
    try {
      await adminSend(`/api/admin/community/${submissionId}/comments/${commentId}`, "PATCH", { status })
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
        <button type="button" className="adm-btn" disabled={busy} onClick={() => setStatus("APPROVED")}>
          <Check size={16} aria-hidden="true" />
          Approve
        </button>
      )}
      {currentStatus !== "REJECTED" && (
        <button type="button" className="adm-btn" disabled={busy} onClick={() => setStatus("REJECTED")}>
          <X size={16} aria-hidden="true" />
          Reject
        </button>
      )}
      {error && <p role="alert" data-tone="fail">{error}</p>}
    </div>
  )
}
