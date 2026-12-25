"use client"

import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { useCallback, useEffect, useState } from "react"
import { Loader2, Trash2, Download, CheckCircle2, ChevronRight, ChevronDown, Pencil } from "lucide-react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet, apiSend } from "./api"
import { RunDetail } from "./RunDetail"
import { TeamLookup } from "./TeamLookup"
import { PlaceUnassignedPanel } from "./PlaceUnassignedPanel"
import type { ParticipantRow, RunSummary } from "./types"

interface RunsTabProps {
  cohort: string
  refreshKey: number
}

export function RunsTab({ cohort, refreshKey }: RunsTabProps) {
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [directory, setDirectory] = useState<Map<string, ParticipantRow> | null>(null)
  const [directoryLoading, setDirectoryLoading] = useState(false)

  const [editingNameId, setEditingNameId] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState("")
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null)
  const [notesDraft, setNotesDraft] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRuns(await apiGet<RunSummary[]>(`/api/admin/impact-lab/runs?cohort=${cohort}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => { void load() }, [load, refreshKey])
  // Reset the participant directory and any open rows when the cohort changes —
  // ids from one cohort's directory must never resolve names for another's.
  useEffect(() => { setDirectory(null); setExpanded(new Set()) }, [cohort])

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    if (!directory && !directoryLoading) {
      setDirectoryLoading(true)
      apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants?cohort=${cohort}`)
        .then((rows) => setDirectory(new Map(rows.map((p) => [p.id, p]))))
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load participants"))
        .finally(() => setDirectoryLoading(false))
    }
  }

  async function markFinal(id: string) {
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${id}`, "PATCH", { isFinal: true })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark final")
    } finally {
      setBusy(false)
    }
  }

  const [removing, setRemoving] = useState<RunSummary | null>(null)
  const [marking, setMarking] = useState<RunSummary | null>(null)

  async function remove(id: string) {
    setRemoving(null)
    setBusy(true)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${id}`, "DELETE")
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete")
    } finally {
      setBusy(false)
    }
  }

  async function saveName(id: string) {
    const name = nameDraft.trim()
    if (!name) return
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${id}`, "PATCH", { name })
      setEditingNameId(null)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to rename")
    } finally {
      setBusy(false)
    }
  }

  async function saveNotes(id: string) {
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${id}`, "PATCH", { notes: notesDraft.trim() || null })
      setEditingNotesId(null)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save notes")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <TeamLookup cohort={cohort} />

      {runs.some((r) => r.isFinal) && <PlaceUnassignedPanel cohort={cohort} onApplied={load} />}

      {error && (
        <div role="alert" className="lab-alert">
          <span>{error}</span>
          <button type="button" className="adm-btn" onClick={() => void load()}>Reload</button>
        </div>
      )}

      <Panel title={loading ? "Saved runs" : `Saved runs (${runs.length})`} flush>
        {loading ? (
          <div className="p-8 text-center" role="status" aria-label="Loading">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
          </div>
        ) : runs.length === 0 ? (
          <EmptyState message="No saved runs yet. Generate and save one from the Matching tab." />
        ) : (
          <ul className="adm-rows">
            {runs.map((run) => {
              const isExpanded = expanded.has(run.id)
              return (
                <li key={run.id}>
                  <div className="space-y-2 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleExpand(run.id)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? `Collapse ${run.name}` : `Expand ${run.name}`}
                        className="lab-run-name"
                      >
                        {isExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                        <span>{run.name}</span>
                      </button>
                      {run.isFinal ? (
                        <span className="adm-badge" data-tone="go">
                          <CheckCircle2 size={13} aria-hidden="true" /> Final, on participant dashboards
                        </span>
                      ) : (
                        <span className="adm-badge" data-tone="done">Draft</span>
                      )}
                    </div>
                    <p className="lab-note">
                      {run.teamCount} teams · average {run.averageScore} · {run.unassignedCount} unassigned
                    </p>

                    {editingNameId === run.id && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          aria-label={`Rename ${run.name}`}
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          className="adm-input max-w-sm"
                        />
                        <button type="button" className="adm-btn" data-variant="primary" onClick={() => saveName(run.id)} disabled={busy || !nameDraft.trim()}>Save name</button>
                        <button type="button" className="adm-btn" data-variant="ghost" onClick={() => setEditingNameId(null)}>Cancel</button>
                      </div>
                    )}

                    {editingNotesId === run.id ? (
                      <div className="space-y-2">
                        <textarea
                          aria-label={`Notes for ${run.name}`}
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          rows={3}
                          className="adm-input"
                        />
                        <div className="flex gap-2">
                          <button type="button" className="adm-btn" data-variant="primary" onClick={() => saveNotes(run.id)} disabled={busy}>Save notes</button>
                          <button type="button" className="adm-btn" data-variant="ghost" onClick={() => setEditingNotesId(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      run.notes && <p className="lab-note">{run.notes}</p>
                    )}

                    <div className="lab-actions">
                      {!run.isFinal && (
                        <button type="button" onClick={() => setMarking(run)} disabled={busy} className="adm-btn" data-variant="primary">
                          <CheckCircle2 className="h-4 w-4" /> Mark final
                        </button>
                      )}
                      <button type="button" className="adm-btn" onClick={() => { setEditingNameId(run.id); setNameDraft(run.name) }}>
                        <Pencil className="h-4 w-4" /> Rename
                      </button>
                      <button type="button" className="adm-btn" onClick={() => { setEditingNotesId(run.id); setNotesDraft(run.notes ?? "") }}>
                        {run.notes ? "Edit notes" : "Add notes"}
                      </button>
                      <a href={`/api/admin/impact-lab/runs/${run.id}/export`} className="adm-btn">
                        <Download className="h-4 w-4" /> Export CSV
                      </a>
                      <button type="button" onClick={() => setRemoving(run)} disabled={busy} aria-label={`Delete ${run.name}`} className="adm-btn" data-variant="danger">
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </div>
                  </div>
                  {isExpanded && <RunDetail runId={run.id} directory={directory ?? new Map()} onChanged={load} />}
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
      <ConfirmDialog
        open={marking !== null}
        title="Mark this run final?"
        description={`Every participant of this event sees the teams in ${marking?.name ?? ""} on their dashboard, and judging uses them. It replaces any run marked final before.`}
        confirmLabel="Mark final"
        onCancel={() => setMarking(null)}
        onConfirm={() => {
          const id = marking?.id
          setMarking(null)
          if (id) void markFinal(id)
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        danger
        title="Delete this run?"
        description={`${removing?.name ?? ""} is deleted${removing?.isFinal ? ". It is the final run: its submissions and scores are deleted with it" : ", with any submissions and scores saved against it"}. This cannot be undone.`}
        confirmLabel="Delete run"
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && void remove(removing.id)}
      />
    </div>
  )
}
