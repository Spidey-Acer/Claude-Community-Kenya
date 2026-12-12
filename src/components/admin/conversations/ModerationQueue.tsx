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
            className={`px-2.5 py-1.5 rounded text-[11px] font-body border transition-all ${
              status === tab.value
                ? "bg-green-primary/10 border-green-primary/30 text-green-primary"
                : "bg-bg-card border-border-default text-text-dim hover:text-text-secondary"
            }`}
          >
            {tab.label}
            {counts[tab.value] ? <span className="ml-1 text-text-faint">({counts[tab.value]})</span> : null}
          </button>
        ))}
        <button
          onClick={load}
          disabled={loading}
          aria-label="Refresh queue"
          className="ml-auto p-1.5 text-text-faint hover:text-text-secondary transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {error && (
        <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
          {error}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-5 h-5 text-text-faint animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <p className="text-xs font-body text-text-faint py-6 text-center">Nothing here.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={`${row.kind}-${row.id}`} className="bg-bg-card border border-border-default rounded-lg p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-body text-text-secondary font-semibold truncate">
                    {row.submitterName} <span className="text-text-faint font-normal">· {row.county}</span>
                  </div>
                  <div className="text-[10px] font-body text-cyan">
                    {row.kind === "question" ? "Question" : "Contribution"} · {row.context}
                  </div>
                </div>
              </div>
              <p className="text-xs font-mono text-text-secondary leading-relaxed whitespace-pre-wrap mb-3">{row.body}</p>
              {/* Comfortable at 390px — three full-width stacked buttons, not a cramped row. */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => moderate(row, "APPROVED")}
                  disabled={pendingRowId === row.id}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body font-semibold text-green-primary transition-all disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
                <button
                  onClick={() => moderate(row, "FEATURED")}
                  disabled={pendingRowId === row.id}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 bg-cyan/10 hover:bg-cyan/20 border border-cyan/30 rounded text-[11px] font-body font-semibold text-cyan transition-all disabled:opacity-50"
                >
                  <Star className="w-3.5 h-3.5" />
                  Feature
                </button>
                <button
                  onClick={() => moderate(row, "REJECTED")}
                  disabled={pendingRowId === row.id}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 bg-red/10 hover:bg-red/20 border border-red/30 rounded text-[11px] font-body font-semibold text-red transition-all disabled:opacity-50"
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
