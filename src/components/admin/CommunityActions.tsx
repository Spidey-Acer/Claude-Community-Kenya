"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, X, Trash2, Loader2 } from "lucide-react"

interface CommunityActionsProps {
  id: string
  title: string
  currentStatus: string
}

export function CommunityActions({ id, title, currentStatus }: CommunityActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleStatusChange(newStatus: string) {
    setError(null)
    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json()

        const res = await fetch(`/api/admin/community/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ status: newStatus }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to update status")
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  function handleDelete() {
    setError(null)
    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json()

        const res = await fetch(`/api/admin/community/${id}`, {
          method: "DELETE",
          headers: { "x-csrf-token": csrfToken },
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to delete")
        router.push("/admin/community")
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  return (
    <div className="space-y-2">
      {error && (
        <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
          {error}
        </div>
      )}

      {currentStatus !== "APPROVED" && (
        <button
          onClick={() => handleStatusChange("APPROVED")}
          disabled={isPending}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body font-semibold text-green-primary transition-all disabled:opacity-50"
        >
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
          Approve
        </button>
      )}

      {currentStatus !== "REJECTED" && (
        <button
          onClick={() => handleStatusChange("REJECTED")}
          disabled={isPending}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-amber/10 hover:bg-amber/20 border border-amber/30 rounded text-[11px] font-body font-semibold text-amber transition-all disabled:opacity-50"
        >
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
          Reject
        </button>
      )}

      {showDeleteConfirm ? (
        <div className="space-y-2">
          <p className="text-[11px] font-body text-red">
            Delete &ldquo;{title}&rdquo;? This cannot be undone.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-red/10 hover:bg-red/20 border border-red/30 rounded text-[11px] font-body font-semibold text-red transition-all disabled:opacity-50"
            >
              {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
              Confirm
            </button>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              disabled={isPending}
              className="flex-1 px-3 py-2 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim transition-all disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-red/10 hover:bg-red/20 border border-red/30 rounded text-[11px] font-body font-semibold text-red transition-all"
        >
          <Trash2 className="w-3 h-3" />
          Delete Submission
        </button>
      )}
    </div>
  )
}
