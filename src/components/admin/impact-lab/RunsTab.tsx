"use client"

import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Fragment, useCallback, useEffect, useState } from "react"
import { Loader2, Trash2, Download, CheckCircle2, ChevronRight, ChevronDown, Pencil, Save, X } from "lucide-react"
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

      {error && <div className="p-2 bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-fail)]">{error}</div>}
      <div className="bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-[var(--adm-muted)] mx-auto" /></div>
        ) : runs.length === 0 ? (
          <div className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">No saved runs yet — generate and save from the Matching tab.</div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--adm-line)]">
                {["Name", "Teams", "Avg", "Unassigned", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-[13px] font-mono font-semibold text-[var(--adm-muted)] ">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-line)]">
              {runs.map((run) => {
                const isExpanded = expanded.has(run.id)
                return (
                  <Fragment key={run.id}>
                    <tr className="hover:bg-[var(--adm-l1)]">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          <button
                            onClick={() => toggleExpand(run.id)}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? `Collapse ${run.name}` : `Expand ${run.name}`}
                            className="mt-0.5 text-[var(--adm-muted)] hover:text-[var(--adm-text-2)] flex-shrink-0"
                          >
                            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            {editingNameId === run.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  aria-label={`Rename ${run.name}`}
                                  value={nameDraft}
                                  onChange={(e) => setNameDraft(e.target.value)}
                                  className="adm-input w-40"
                                />
                                <button onClick={() => saveName(run.id)} disabled={busy || !nameDraft.trim()} title="Save name" aria-label="Save name" className="text-[var(--adm-go)] hover:text-[var(--adm-go)] disabled:opacity-40">
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => setEditingNameId(null)} title="Cancel" aria-label="Cancel rename" className="text-[var(--adm-muted)] hover:text-[var(--adm-text-2)]">
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-mono text-[var(--adm-text)]">{run.name}</span>
                                <button
                                  onClick={() => { setEditingNameId(run.id); setNameDraft(run.name) }}
                                  title="Rename"
                                  aria-label={`Rename ${run.name}`}
                                  className="text-[var(--adm-muted)] hover:text-[var(--adm-text-2)]"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </div>
                            )}

                            {editingNotesId === run.id ? (
                              <div className="mt-1 space-y-1">
                                <textarea
                                  aria-label={`Notes for ${run.name}`}
                                  value={notesDraft}
                                  onChange={(e) => setNotesDraft(e.target.value)}
                                  rows={2}
                                  className="adm-input"
                                />
                                <div className="flex items-center gap-2">
                                  <button onClick={() => saveNotes(run.id)} disabled={busy} className="text-[13px] font-mono text-[var(--adm-go)] hover:underline disabled:opacity-40">Save notes</button>
                                  <button onClick={() => setEditingNotesId(null)} className="text-[13px] font-mono text-[var(--adm-muted)] hover:underline">Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => { setEditingNotesId(run.id); setNotesDraft(run.notes ?? "") }}
                                className="mt-0.5 block text-[13px] font-mono text-[var(--adm-muted)] hover:text-[var(--adm-muted)] text-left"
                              >
                                {run.notes || "+ add notes"}
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-text-2)]">{run.teamCount}</td>
                      <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-go)]">{run.averageScore}</td>
                      <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-text-2)]">{run.unassignedCount}</td>
                      <td className="px-4 py-3">
                        {run.isFinal ? (
                          <div className="flex flex-col gap-1">
                            <span className="text-[13px] font-mono px-2 py-0.5 rounded bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] text-[var(--adm-go)] w-fit">FINAL</span>
                            <span className="text-[13px] font-mono text-[var(--adm-go)]">LIVE on participant dashboards</span>
                          </div>
                        ) : (
                          <span className="text-[13px] font-mono text-[var(--adm-muted)]">draft</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {!run.isFinal && (
                            <button type="button" onClick={() => markFinal(run.id)} disabled={busy} className="adm-btn" data-variant="primary"><CheckCircle2 className="h-4 w-4" /> Mark final</button>
                          )}
                          <a href={`/api/admin/impact-lab/runs/${run.id}/export`} title="Export teams CSV" aria-label="Export teams CSV" className="adm-btn" data-icon><Download className="h-4 w-4" /></a>
                          <button type="button" onClick={() => setRemoving(run)} disabled={busy} title="Delete" aria-label={`Delete ${run.name}`} className="adm-btn" data-variant="danger" data-icon><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={6} className="p-0">
                          <RunDetail
                            runId={run.id}
                            directory={directory ?? new Map()}
                            onChanged={load}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
          </div>
        )}
      </div>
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
