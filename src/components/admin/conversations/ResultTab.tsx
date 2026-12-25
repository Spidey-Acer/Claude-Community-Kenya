"use client"

import { useEffect, useState, useTransition } from "react"
import { Loader2, Trash2, Send, Plus, X } from "lucide-react"
import { csrfHeaders } from "@/lib/csrf-client"
import type { ResultEntry, ConversationsResult } from "./types"

interface ApprovedContribution {
  id: string
  body: string
  submitterName: string
  county: string
  context: string
}

const MAX_RUNNERS_UP = 2
const EMPTY_ENTRY: ResultEntry = { title: "", statement: "" }

/**
 * The Saturday-5pm tab: publish or clear the room's decided problem. Entries
 * can be picked from this event's APPROVED/FEATURED contributions or typed
 * free-text — the room's dot vote is sovereign, this just records its output.
 */
export function ResultTab({
  eventId,
  initialResult,
}: {
  eventId: string
  initialResult: ConversationsResult | null
}) {
  const [result, setResult] = useState<ConversationsResult | null>(initialResult)
  const [pool, setPool] = useState<ApprovedContribution[]>([])
  const [winner, setWinner] = useState<ResultEntry>(EMPTY_ENTRY)
  const [runnersUp, setRunnersUp] = useState<ResultEntry[]>([])
  const [runnerUpFieldErrors, setRunnerUpFieldErrors] = useState<Record<number, string>>({})
  const [note, setNote] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadPool() {
      try {
        const [approved, featured] = await Promise.all([
          fetch(`/api/admin/moderation?eventId=${eventId}&status=APPROVED`).then((r) => r.json()),
          fetch(`/api/admin/moderation?eventId=${eventId}&status=FEATURED`).then((r) => r.json()),
        ])
        const rows = [...(approved.data ?? []), ...(featured.data ?? [])].filter(
          (r: { kind: string }) => r.kind === "contribution"
        )
        setPool(rows)
      } catch {
        // Non-fatal — free-text entry still works without the pool.
      }
    }
    loadPool()
  }, [eventId])

  function applyPick(entry: ResultEntry, setEntry: (e: ResultEntry) => void, contributionId: string) {
    const picked = pool.find((c) => c.id === contributionId)
    if (!picked) return
    setEntry({ title: `${picked.submitterName}, ${picked.county}`, statement: picked.body })
  }

  function addRunnerUp() {
    if (runnersUp.length >= MAX_RUNNERS_UP) return
    setRunnersUp((prev) => [...prev, EMPTY_ENTRY])
  }

  function updateRunnerUp(index: number, entry: ResultEntry) {
    setRunnersUp((prev) => prev.map((r, i) => (i === index ? entry : r)))
    setRunnerUpFieldErrors((prev) => {
      if (!(index in prev)) return prev
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  function removeRunnerUp(index: number) {
    setRunnersUp((prev) => prev.filter((_, i) => i !== index))
    setRunnerUpFieldErrors((prev) => {
      const next: Record<number, string> = {}
      for (const [i, msg] of Object.entries(prev)) {
        const n = Number(i)
        if (n < index) next[n] = msg
        else if (n > index) next[n - 1] = msg
      }
      return next
    })
  }

  function publish() {
    setError(null)

    // Half-filled runner-ups reach the server as a 400 today; catching them
    // here names the specific missing field instead of a generic failure.
    // Fully-blank entries (added via "Add runner-up", never touched) are
    // dropped silently rather than blocked — they're not omissions.
    const cleanedRunnersUp: ResultEntry[] = []
    const fieldErrors: Record<number, string> = {}
    runnersUp.forEach((entry, i) => {
      const hasTitle = entry.title.trim() !== ""
      const hasStatement = entry.statement.trim() !== ""
      if (!hasTitle && !hasStatement) return
      if (hasTitle !== hasStatement) {
        fieldErrors[i] = hasTitle ? "Statement is required" : "Title is required"
        return
      }
      cleanedRunnersUp.push(entry)
    })
    if (Object.keys(fieldErrors).length > 0) {
      setRunnerUpFieldErrors(fieldErrors)
      setError("Fix the runner-up fields below before publishing.")
      return
    }
    setRunnerUpFieldErrors({})

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/conversations/${eventId}/result`, {
          method: "PUT",
          headers: await csrfHeaders(),
          body: JSON.stringify({ winner, runnersUp: cleanedRunnersUp, note: note || undefined }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to publish result")
        setResult(data.data.result)
        setConfirming(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  function clearResult() {
    setError(null)
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/conversations/${eventId}/result`, {
          method: "DELETE",
          headers: await csrfHeaders(),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to clear result")
        setResult(null)
        setClearing(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-2 bg-[var(--adm-fail)]/10 border border-[var(--adm-fail)]/30 rounded text-[13px] font-mono text-[var(--adm-fail)]">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-[var(--adm-go)]/5 border border-[var(--adm-go)]/30 rounded-lg p-4 space-y-2">
          <div className="text-[13px] font-mono font-semibold text-[var(--adm-go)]">Published</div>
          <div className="text-sm font-mono text-[var(--adm-text)] font-semibold">{result.winner.title}</div>
          <p className="text-[13px] font-mono text-[var(--adm-text)]">{result.winner.statement}</p>
          {result.runnersUp.length > 0 && (
            <div className="pt-1 space-y-1">
              {result.runnersUp.map((r, i) => (
                <div key={i} className="text-[13px] font-mono text-[var(--adm-muted)]">
                  Runner-up: {r.title}
                </div>
              ))}
            </div>
          )}
          <div className="text-[13px] font-mono text-[var(--adm-muted)] pt-1">
            Published {new Date(result.publishedAt).toLocaleString()}
          </div>
          {clearing ? (
            <div className="flex gap-2 pt-2">
              <button
                onClick={clearResult}
                disabled={isPending}
                className="adm-btn justify-center flex-1" data-variant="danger"
              >
                {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                Confirm clear
              </button>
              <button
                onClick={() => setClearing(false)}
                className="adm-btn justify-center flex-1"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setClearing(true)}
              className="mt-2 flex items-center gap-1.5 text-[13px] font-mono text-[var(--adm-fail)] hover:underline"
            >
              <Trash2 className="w-3 h-3" />
              Clear result
            </button>
          )}
        </div>
      )}

      <div className="adm-panel p-4">
        <h2 className="text-[13px] font-mono font-semibold text-[var(--adm-muted)]">
          {result ? "Republish" : "Publish result"}
        </h2>

        <ResultEntryFields
          label="Winner"
          entry={winner}
          onChange={setWinner}
          pool={pool}
          onPick={(id) => applyPick(winner, setWinner, id)}
        />

        {runnersUp.map((entry, i) => (
          <div key={i} className="relative">
            <ResultEntryFields
              label={`Runner-up ${i + 1}`}
              entry={entry}
              onChange={(e) => updateRunnerUp(i, e)}
              pool={pool}
              onPick={(id) => applyPick(entry, (e) => updateRunnerUp(i, e), id)}
              error={runnerUpFieldErrors[i]}
            />
            <button
              onClick={() => removeRunnerUp(i)}
              aria-label={`Remove runner-up ${i + 1}`}
              className="adm-btn justify-self-start self-start" data-variant="ghost"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {runnersUp.length < MAX_RUNNERS_UP && (
          <button
            onClick={addRunnerUp}
            className="adm-btn justify-self-start self-start" data-variant="ghost"
          >
            <Plus className="w-3 h-3" />
            Add runner-up
          </button>
        )}

        <div>
          <label className="block text-[13px] font-mono text-[var(--adm-muted)] mb-1.5">Note (optional)</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={500}
            className="adm-input resize-none"
          />
        </div>

        {confirming ? (
          <div className="flex gap-2">
            <button
              onClick={publish}
              disabled={isPending || !winner.title || !winner.statement}
              className="adm-btn justify-center flex-1" data-variant="primary"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Confirm publish — Nairobi picked this
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="adm-btn justify-center"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            disabled={!winner.title || !winner.statement}
            className="adm-btn justify-center w-full" data-variant="primary"
          >
            <Send className="w-4 h-4" />
            Publish
          </button>
        )}
      </div>
    </div>
  )
}

function ResultEntryFields({
  label, entry, onChange, pool, onPick, error,
}: {
  label: string
  entry: ResultEntry
  onChange: (entry: ResultEntry) => void
  pool: ApprovedContribution[]
  onPick: (contributionId: string) => void
  error?: string
}) {
  return (
    <div className="space-y-2 bg-[var(--adm-l2)] border border-[var(--adm-line)] rounded-lg p-3">
      <div className="text-[13px] font-mono text-[var(--adm-muted)]">{label}</div>
      {pool.length > 0 && (
        <select
          defaultValue=""
          onChange={(e) => e.target.value && onPick(e.target.value)}
          className="adm-input"
        >
          <option value="">Pick from approved contributions…</option>
          {pool.map((c) => (
            <option key={c.id} value={c.id}>
              {c.submitterName} ({c.county}) — {c.body.slice(0, 60)}
              {c.body.length > 60 ? "…" : ""}
            </option>
          ))}
        </select>
      )}
      <input
        value={entry.title}
        onChange={(e) => onChange({ ...entry, title: e.target.value })}
        placeholder="Title"
        maxLength={150}
        className="adm-input"
      />
      <textarea
        value={entry.statement}
        onChange={(e) => onChange({ ...entry, statement: e.target.value })}
        placeholder="Statement"
        rows={2}
        maxLength={600}
        className="adm-input resize-none"
      />
      {error && <div className="text-[13px] font-mono text-[var(--adm-fail)]">{error}</div>}
    </div>
  )
}
