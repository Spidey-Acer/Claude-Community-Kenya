"use client"

import { useEffect, useState, useTransition } from "react"
import { Trash2, Plus, X } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Field, Select, TextArea } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning"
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

  const [stored, setStored] = useState(() => JSON.stringify([EMPTY_ENTRY, [], ""]))
  const [published, setPublished] = useState(false)
  const dirty = JSON.stringify([winner, runnersUp, note]) !== stored
  useUnsavedWarning(dirty)

  function discard() {
    const [w, r, n] = JSON.parse(stored) as [ResultEntry, ResultEntry[], string]
    setWinner(w)
    setRunnersUp(r)
    setNote(n)
    setRunnerUpFieldErrors({})
    setError(null)
  }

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
    setConfirming(false)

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
        setStored(JSON.stringify([winner, runnersUp, note]))
        setPublished(true)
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
        setPublished(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  const complete = winner.title.trim() !== "" && winner.statement.trim() !== ""
  const state: SaveState = isPending ? "saving" : error ? "failed" : dirty ? "unsaved" : published ? "saved" : "clean"

  return (
    <div className="grid min-w-0 gap-4">
      {result && (
        <Panel title="Published">
          <div className="grid gap-2">
            <p className="adm-row-title">{result.winner.title}</p>
            <p className="break-words text-sm">{result.winner.statement}</p>
            {result.runnersUp.map((r, i) => (
              <p key={i} className="adm-row-sub">Runner-up: {r.title}</p>
            ))}
            <p className="adm-row-sub">Published {new Date(result.publishedAt).toLocaleString()}</p>
            <button type="button" className="adm-btn justify-self-start" data-variant="danger" disabled={isPending} onClick={() => setClearing(true)}>
              <Trash2 size={16} aria-hidden="true" />
              Clear result
            </button>
          </div>
        </Panel>
      )}

      <Panel title={result ? "Republish" : "Publish result"}>
        <div className="grid gap-4">
          <ResultEntryFields label="Winner" entry={winner} onChange={setWinner} pool={pool} onPick={(id) => applyPick(winner, setWinner, id)} />
          {!complete && dirty && <p className="adm-row-sub">The winner needs a title and a statement.</p>}
          {runnersUp.map((entry, i) => (
            <div key={i} className="grid min-w-0 gap-2">
              <ResultEntryFields
                label={`Runner-up ${i + 1}`}
                entry={entry}
                onChange={(e) => updateRunnerUp(i, e)}
                pool={pool}
                onPick={(id) => applyPick(entry, (e) => updateRunnerUp(i, e), id)}
                error={runnerUpFieldErrors[i]}
              />
              <button type="button" className="adm-btn justify-self-start" data-variant="ghost" onClick={() => removeRunnerUp(i)}>
                <X size={16} aria-hidden="true" />
                Remove runner-up {i + 1}
              </button>
            </div>
          ))}
          {runnersUp.length < MAX_RUNNERS_UP && (
            <button type="button" className="adm-btn justify-self-start" onClick={addRunnerUp}>
              <Plus size={16} aria-hidden="true" />
              Add runner-up
            </button>
          )}
          <TextArea label="Note (optional)" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Panel>

      <SaveBar
        state={state}
        detail={error ?? undefined}
        saveLabel="Publish"
        onSave={() => (complete ? setConfirming(true) : setError("The winner needs a title and a statement."))}
        onDiscard={discard}
      />
      <ConfirmDialog
        open={confirming}
        title="Publish this result?"
        description="It appears on the public event page. Nairobi picked this."
        goesWith={[winner.title]}
        confirmLabel="Confirm publish"
        busy={isPending}
        onConfirm={publish}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        open={clearing}
        title="Clear the published result?"
        description="It is removed from the public event page."
        confirmLabel="Confirm clear"
        danger
        busy={isPending}
        onConfirm={clearResult}
        onCancel={() => setClearing(false)}
      />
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
    <fieldset className="m-0 grid min-w-0 gap-3 rounded border border-[var(--adm-line)] p-3">
      <legend className="adm-row-sub px-1 font-mono">{label}</legend>
      {pool.length > 0 && (
        <Select
          label={`${label}: pick from approved contributions`}
          value=""
          onChange={(e) => e.target.value && onPick(e.target.value)}
          options={[
            { value: "", label: "Choose" },
            ...pool.map((c) => ({ value: c.id, label: `${c.submitterName} (${c.county}) — ${c.body.slice(0, 60)}${c.body.length > 60 ? "…" : ""}` })),
          ]}
        />
      )}
      <Field label={`${label} title`} maxLength={150} value={entry.title} onChange={(e) => onChange({ ...entry, title: e.target.value })} />
      <TextArea label={`${label} statement`} rows={2} maxLength={600} error={error} value={entry.statement} onChange={(e) => onChange({ ...entry, statement: e.target.value })} />
    </fieldset>
  )
}
