"use client"

import { useEffect, useState, useCallback } from "react"
import { Check, Star, X, Loader2, RefreshCw } from "lucide-react"
import { csrfHeaders } from "@/lib/csrf-client"

type ModerationStatus = "PENDING" | "APPROVED" | "FEATURED" | "REJECTED"
type QueueKind = "question" | "contribution"

interface QueueRow {
  kind: QueueKind
  id: string
  body: string
  submitterName: string
  county: string
  status: ModerationStatus
  createdAt: string
  eventId: string
  eventTitle: string
  context: string
}

const STATUS_TABS: { value: ModerationStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "FEATURED", label: "Featured" },
  { value: "REJECTED", label: "Rejected" },
]

/**
 * The combined EventQuestion / EventContribution moderation feed. Reused by
 * the Moderation tab (both kinds) and the Q&A tab (kindFilter="question").
 * 2-tap: one tap picks the row's target status, the row leaves the current
 * filter immediately (optimistic) since the common case is clearing PENDING.
 */
export function ModerationQueue({ eventId, kindFilter }: { eventId: string; kindFilter?: QueueKind }) {
  const [status, setStatus] = useState<ModerationStatus>("PENDING")
  const [rows, setRows] = useState<QueueRow[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingRowId, setPendingRowId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/moderation?eventId=${eventId}&status=${status}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to load queue")
      const allRows: QueueRow[] = data.data
      setRows(kindFilter ? allRows.filter((r) => r.kind === kindFilter) : allRows)
      setCounts(data.counts ?? {})
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }, [eventId, status, kindFilter])

  useEffect(() => {
    load()
  }, [load])

  async function moderate(row: QueueRow, target: Exclude<ModerationStatus, "PENDING">) {
    setPendingRowId(row.id)
    setError(null)
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "PATCH",
        headers: await csrfHeaders(),
        body: JSON.stringify({ kind: row.kind, id: row.id, status: target }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to update")
      // Optimistic: row leaves this filtered view immediately.
      setRows((prev) => prev.filter((r) => r.id !== row.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setPendingRowId(null)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatus(tab.value)}
            className="adm-btn" data-variant={status === tab.value ? "primary" : "ghost"}
          >
            {tab.label}
            {counts[tab.value] ? <span className="ml-1 text-[var(--adm-muted)]">({counts[tab.value]})</span> : null}
          </button>
        ))}
        <button
          onClick={load}
          disabled={loading}
          aria-label="Refresh queue"
          className="adm-btn justify-self-start self-start" data-variant="ghost"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {error && (
        <div className="p-2 bg-[var(--adm-fail)]/10 border border-[var(--adm-fail)]/30 rounded text-[13px] font-mono text-[var(--adm-fail)]">
          {error}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-5 h-5 text-[var(--adm-muted)] animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <p className="text-[13px] font-mono text-[var(--adm-muted)] py-6 text-center">Nothing here.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={`${row.kind}-${row.id}`} className="bg-[var(--adm-l2)] border border-[var(--adm-line)] rounded-lg p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-mono text-[var(--adm-text)] font-semibold break-words">
                    {row.submitterName} <span className="text-[var(--adm-muted)] font-normal">· {row.county}</span>
                  </div>
                  <div className="text-[13px] font-mono text-[var(--adm-info)]">
                    {row.kind === "question" ? "Question" : "Contribution"} · {row.context}
                  </div>
                </div>
              </div>
              <p className="text-[13px] font-mono text-[var(--adm-text)] leading-relaxed whitespace-pre-wrap mb-3">{row.body}</p>
              {/* Comfortable at 390px — three full-width stacked buttons, not a cramped row. */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => moderate(row, "APPROVED")}
                  disabled={pendingRowId === row.id}
                  className="adm-btn justify-center"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
                <button
                  onClick={() => moderate(row, "FEATURED")}
                  disabled={pendingRowId === row.id}
                  className="adm-btn justify-center"
                >
                  <Star className="w-3.5 h-3.5" />
                  Feature
                </button>
                <button
                  onClick={() => moderate(row, "REJECTED")}
                  disabled={pendingRowId === row.id}
                  className="adm-btn justify-center" data-variant="danger"
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
