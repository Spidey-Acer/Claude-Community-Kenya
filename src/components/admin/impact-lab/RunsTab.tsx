"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import { Loader2, Trash2, Download, CheckCircle2, ChevronRight, ChevronDown, Pencil, Save, X } from "lucide-react"
import { ApiError, apiGet, apiSend } from "./api"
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
      try {
        await apiSend(`/api/admin/impact-lab/runs/${id}`, "PATCH", { isFinal: true })
      } catch (e) {
        // Another run is already final: the server names what hangs off it and
        // waits for an explicit replacement — swapping the final run detaches
        // every submission and score written against the old one.
        if (!(e instanceof ApiError) || e.code !== "FINAL_EXISTS") throw e
        if (!window.confirm(`${e.message}\n\nReplace the final run?`)) return
        await apiSend(`/api/admin/impact-lab/runs/${id}`, "PATCH", {
          isFinal: true,
          replaceFinal: true,
        })
      }
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mark final")
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete the run "${name}"? This cannot be undone.`)) return
    setBusy(true)
    setError(null)
    try {
      try {
        await apiSend(`/api/admin/impact-lab/runs/${id}`, "DELETE")
      } catch (e) {
        // The run still has submissions or scores: the server refuses until the
        // organiser confirms the cascade in so many words.
        if (!(e instanceof ApiError) || e.code !== "RUN_HAS_WORK") throw e
        if (!window.confirm(`${e.message}\n\nDelete the run and everything attached to it?`)) return
        await apiSend(`/api/admin/impact-lab/runs/${id}?confirm=cascade`, "DELETE")
      }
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

      {error && <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">{error}</div>}
      <div className="bg-bg-secondary border border-border-default rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-text-faint mx-auto" /></div>
        ) : runs.length === 0 ? (
          <div className="p-8 text-center text-sm font-body text-text-faint">No saved runs yet — generate and save from the Matching tab.</div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-border-default">
                {["Name", "Teams", "Avg", "Unassigned", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {runs.map((run) => {
                const isExpanded = expanded.has(run.id)
                return (
                  <Fragment key={run.id}>
                    <tr className="hover:bg-bg-card">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          <button
                            onClick={() => toggleExpand(run.id)}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? `Collapse ${run.name}` : `Expand ${run.name}`}
                            className="mt-0.5 text-text-faint hover:text-text-dim flex-shrink-0"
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
                                  className="bg-bg-card border border-border-default rounded px-1.5 py-0.5 text-sm font-body text-text-primary w-40"
                                />
                                <button onClick={() => saveName(run.id)} disabled={busy || !nameDraft.trim()} title="Save name" aria-label="Save name" className="text-green-primary/70 hover:text-green-primary disabled:opacity-40">
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => setEditingNameId(null)} title="Cancel" aria-label="Cancel rename" className="text-text-faint hover:text-text-dim">
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-body text-text-primary">{run.name}</span>
                                <button
                                  onClick={() => { setEditingNameId(run.id); setNameDraft(run.name) }}
                                  title="Rename"
                                  aria-label={`Rename ${run.name}`}
                                  className="text-text-faint hover:text-text-dim"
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
                                  className="w-full bg-bg-card border border-border-default rounded px-1.5 py-1 text-[11px] font-body text-text-primary"
                                />
                                <div className="flex items-center gap-2">
                                  <button onClick={() => saveNotes(run.id)} disabled={busy} className="text-[10px] font-body text-green-primary hover:underline disabled:opacity-40">Save notes</button>
                                  <button onClick={() => setEditingNotesId(null)} className="text-[10px] font-body text-text-faint hover:underline">Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => { setEditingNotesId(run.id); setNotesDraft(run.notes ?? "") }}
                                className="mt-0.5 block text-[11px] font-body text-text-faint hover:text-text-dim text-left"
                              >
                                {run.notes || "+ add notes"}
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">{run.teamCount}</td>
                      <td className="px-4 py-3 text-[11px] font-body text-green-primary">{run.averageScore}</td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">{run.unassignedCount}</td>
                      <td className="px-4 py-3">
                        {run.isFinal ? (
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-body px-2 py-0.5 rounded bg-green-primary/10 border border-green-primary/30 text-green-primary w-fit">FINAL</span>
                            <span className="text-[10px] font-body text-green-primary">LIVE on participant dashboards</span>
                          </div>
                        ) : (
                          <span className="text-[10px] font-body text-text-faint">draft</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {!run.isFinal && (
                            <button onClick={() => markFinal(run.id)} disabled={busy} title="Mark final" className="text-green-primary/70 hover:text-green-primary disabled:opacity-40"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                          )}
                          <a href={`/api/admin/impact-lab/runs/${run.id}/export`} title="Export teams CSV" className="text-cyan/70 hover:text-cyan"><Download className="w-3.5 h-3.5" /></a>
                          {run.isFinal ? (
                            <span title="The final run cannot be deleted — mark another run final first" className="text-text-faint opacity-40 cursor-not-allowed"><Trash2 className="w-3.5 h-3.5" /></span>
                          ) : (
                            <button onClick={() => remove(run.id, run.name)} disabled={busy} title="Delete" className="text-red/70 hover:text-red disabled:opacity-40"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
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
    </div>
  )
}
