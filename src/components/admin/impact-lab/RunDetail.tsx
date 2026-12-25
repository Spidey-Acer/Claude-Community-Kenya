"use client"

import { useEffect, useState } from "react"
import { ChevronDown, ChevronRight, Download, Loader2 } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { buildFinalList, type FinalListTeamInput } from "@/lib/impact-lab/final-list"
import {
  extractJoinRequests,
  extractJudgeSignIn,
  extractJudges,
} from "@/lib/impact-lab/roster"
import { trackTone } from "@/lib/impact-lab/track-tone"
import { RunJudgesPanel } from "./RunJudgesPanel"
import type { MatchResult } from "./types"

/** The subset of GET /runs/[id]'s response this view renders. */
interface RunDetailData {
  id: string
  result: MatchResult
  /** Explanations frozen at save time (usually Claude's); null on legacy runs. */
  explanations: { teamId: string; summary: string; source: "deterministic" | "ai" }[] | null
}

/** Minimal shape needed to resolve a member id to a display name and check-in state. */
interface DirectoryEntry {
  fullName: string
  /** ISO timestamp, or null/absent if this participant hasn't checked in. */
  checkedInAt?: string | null
}

const DIMENSION_LABEL: Record<string, string> = {
  roleCoverage: "Role coverage",
  skillBalance: "Skill diversity",
  experienceBalance: "Experience balance",
  interestAlignment: "Shared interests",
  availabilityOverlap: "Availability",
  participantPreferences: "Preferences",
}

interface RunDetailProps {
  runId: string
  /** Participant directory (id → name) for the run's cohort, loaded by the parent tab. */
  directory: Map<string, DirectoryEntry>
  /** Notified after a successful move, so the parent's row summary (team/unassigned counts) can refresh. */
  onChanged?: () => void
}

/** Response from the move branch of PATCH /api/admin/impact-lab/runs/[id]. */
interface MoveResponse extends RunDetailData {
  warning?: string
}

/** Expanded-row detail for a saved matching run: teams, members, scores, warnings. */
export function RunDetail({ runId, directory, onChanged }: RunDetailProps) {
  const [detail, setDetail] = useState<RunDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [moveWarning, setMoveWarning] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [settingTableId, setSettingTableId] = useState<string | null>(null)
  const [numberingTables, setNumberingTables] = useState(false)
  const [renamingTeams, setRenamingTeams] = useState(false)
  const [confirmingRename, setConfirmingRename] = useState(false)
  const [renamingTeamsTableOnly, setRenamingTeamsTableOnly] = useState(false)
  const [confirmingRenameTableOnly, setConfirmingRenameTableOnly] = useState(false)
  const [lockBusy, setLockBusy] = useState(false)
  const [confirmingLock, setConfirmingLock] = useState(false)
  const [newTeamName, setNewTeamName] = useState("")
  const [newTeamMembers, setNewTeamMembers] = useState<string[]>([])
  const [newTeamTrack, setNewTeamTrack] = useState("")
  const [addingTeam, setAddingTeam] = useState(false)
  // null until the organiser toggles it explicitly — until then, the panel's
  // open state follows the lock (open once locked, closed otherwise).
  const [finalListOpen, setFinalListOpen] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    apiGet<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`)
      .then((data) => { if (!cancelled) setDetail(data) })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load run detail") })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [runId])

  /** Move a participant onto `toTeamId`, or unassign them when it's null. */
  async function move(participantId: string, toTeamId: string | null) {
    setMovingId(participantId)
    setError(null)
    setMoveWarning(null)
    try {
      const response = await apiSend<MoveResponse>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        move: { participantId, toTeamId },
      })
      setDetail(response)
      setMoveWarning(response.warning ?? null)
      onChanged?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to move participant")
    } finally {
      setMovingId(null)
    }
  }

  /** Add a new team from people who are on no team yet. Nobody is moved. */
  async function addNewTeam() {
    setAddingTeam(true)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        addTeam: {
          name: newTeamName.trim(),
          memberIds: newTeamMembers,
          ...(newTeamTrack ? { trackKey: newTeamTrack } : {}),
        },
      })
      setDetail(response)
      setNewTeamName("")
      setNewTeamMembers([])
      onChanged?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add team")
    } finally {
      setAddingTeam(false)
    }
  }

  /** Set (or clear, on empty input) one team's table number. */
  async function setTable(teamId: string, table: number | null) {
    setSettingTableId(teamId)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        table: { teamId, table },
      })
      setDetail(response)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to set table number")
    } finally {
      setSettingTableId(null)
    }
  }

  /** Backfill table numbers for any team in this run that doesn't have one. */
  async function numberTables() {
    setNumberingTables(true)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        numberTables: true,
      })
      setDetail(response)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to number tables")
    } finally {
      setNumberingTables(false)
    }
  }

  /**
   * Rename every numbered team to "Table <n> · <track label>". Confirmed
   * inline because it overwrites names members may already have seen — safe
   * mid-judging (scores key on team id) but not a click to make by accident.
   */
  async function renameTeamsByTable() {
    setRenamingTeams(true)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        renameTeamsByTable: true,
      })
      setDetail(response)
      setConfirmingRename(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to name teams by table")
    } finally {
      setRenamingTeams(false)
    }
  }

  /**
   * Rename every numbered team to just "Table <n>" — no track suffix.
   * For runs where a team's `trackKey` was assigned wrong, so the usual
   * rename would print a misleading label. Same confirm-inline reasoning as
   * `renameTeamsByTable`.
   */
  async function renameTeamsByTableOnly() {
    setRenamingTeamsTableOnly(true)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        renameTeamsByTable: "table-only",
      })
      setDetail(response)
      setConfirmingRenameTableOnly(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to name teams by table")
    } finally {
      setRenamingTeamsTableOnly(false)
    }
  }

  /**
   * Lock (or unlock) the roster. Locking is the "Finalize teams" action —
   * organiser move/unassign keeps working either way, only the member
   * self-service add/drop route reads this flag.
   */
  async function setRosterLock(lockRoster: boolean) {
    setLockBusy(true)
    setError(null)
    try {
      const response = await apiSend<RunDetailData>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        lockRoster,
      })
      setDetail(response)
      setConfirmingLock(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update the roster lock")
    } finally {
      setLockBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 text-center bg-[var(--adm-ground)] border-t border-[var(--adm-line)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--adm-muted)] mx-auto" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-3 bg-[var(--adm-ground)] border-t border-[var(--adm-line)] text-[13px] font-mono text-[var(--adm-fail)]">
        {error}
      </div>
    )
  }

  if (!detail) return null

  const { result } = detail
  const summaryByTeam = new Map(
    (detail.explanations ?? []).map((e) => [e.teamId, e])
  )

  const rosterLocked = result.rosterLocked === true
  const finalListIsOpen = finalListOpen ?? rosterLocked

  const trackLabelByKey = new Map(
    (result.settingsUsed?.tracks ?? []).map((t) => [t.key, t.label])
  )
  const finalListTeams: FinalListTeamInput[] = result.teams.map((t) => ({
    id: t.id,
    name: t.name,
    table: (t as { table?: number | null }).table ?? null,
    trackKey: t.trackKey ?? null,
    memberIds: t.memberIds,
  }))
  const finalListParticipants = Array.from(directory.entries()).map(([id, entry]) => ({
    id,
    fullName: entry.fullName,
    checkedIn: Boolean(entry.checkedInAt),
  }))
  const finalList = buildFinalList(finalListTeams, finalListParticipants)
  // Stored on the run's result JSON by the member "ask to join a team" route,
  // which predates no schema for it — read tolerantly, never typed onto
  // MatchResult, so an older run simply shows zero.
  const openJoinRequests = extractJoinRequests(result).filter((r) => r.status === "open")
  // Same story as the join requests: stored on the result JSON, read tolerantly,
  // never typed onto MatchResult. A run with no panel yet simply shows none.
  const judges = extractJudges(result)
  // Anyone in the cohort on no team — late registrations included, since the
  // directory is the live participant list, not the run's snapshot.
  const onATeam = new Set(result.teams.flatMap((t) => t.memberIds))
  const teamless = Array.from(directory.entries()).filter(([id]) => !onATeam.has(id))
  const tracks = result.settingsUsed?.tracks ?? []
  const canAddTeam =
    newTeamName.trim() !== "" && newTeamMembers.length > 0 && (tracks.length === 0 || newTeamTrack !== "")

  return (
    <div className="p-4 space-y-3 bg-[var(--adm-ground)] border-t border-[var(--adm-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded">
        {rosterLocked ? (
          <button
            onClick={() => setRosterLock(false)}
            disabled={lockBusy}
            className="adm-btn" data-variant="primary"
          >
            {lockBusy && <Loader2 className="w-3 h-3 animate-spin" />}
            Teams locked · Unlock
          </button>
        ) : confirmingLock ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-mono text-[var(--adm-wait)]">
              Lock the roster? Members lose add/drop; the desk can still move people.
            </span>
            <button
              onClick={() => setRosterLock(true)}
              disabled={lockBusy}
              className="adm-btn"
            >
              {lockBusy && <Loader2 className="w-3 h-3 animate-spin" />}
              Confirm lock
            </button>
            <button
              onClick={() => setConfirmingLock(false)}
              disabled={lockBusy}
              className="px-2.5 py-1 text-[13px] font-mono text-[var(--adm-text-2)] hover:text-[var(--adm-text)]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingLock(true)}
            className="adm-btn"
          >
            Finalize teams
          </button>
        )}
      </div>

      {result.warnings.length > 0 && (
        <div className="p-2 bg-[color-mix(in_srgb,var(--adm-wait)_5%,transparent)] border border-[color-mix(in_srgb,var(--adm-wait)_20%,transparent)] rounded text-[13px] font-mono text-[var(--adm-wait)] space-y-0.5">
          {result.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
        </div>
      )}

      {moveWarning && (
        <div className="p-2 bg-[color-mix(in_srgb,var(--adm-wait)_5%,transparent)] border border-[color-mix(in_srgb,var(--adm-wait)_20%,transparent)] rounded text-[13px] font-mono text-[var(--adm-wait)]">
          ⚠ {moveWarning}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          onClick={numberTables}
          disabled={numberingTables}
          className="adm-btn"
        >
          {numberingTables ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
          Number tables 1..N
        </button>

        {confirmingRename ? (
          <>
            <span className="text-[13px] font-mono text-[var(--adm-wait)]">
              Rename every numbered team after its table? Overwrites current names.
            </span>
            <button
              onClick={renameTeamsByTable}
              disabled={renamingTeams}
              className="adm-btn"
            >
              {renamingTeams ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              Confirm rename
            </button>
            <button
              onClick={() => setConfirmingRename(false)}
              disabled={renamingTeams}
              className="px-2.5 py-1 text-[13px] font-mono text-[var(--adm-text-2)] hover:text-[var(--adm-text)]"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmingRename(true)}
            className="adm-btn"
          >
            Name teams by table
          </button>
        )}

        {confirmingRenameTableOnly ? (
          <>
            <span className="text-[13px] font-mono text-[var(--adm-wait)]">
              Rename every numbered team to just its table, dropping any track label? Overwrites current names.
            </span>
            <button
              onClick={renameTeamsByTableOnly}
              disabled={renamingTeamsTableOnly}
              className="adm-btn"
            >
              {renamingTeamsTableOnly ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              Confirm rename
            </button>
            <button
              onClick={() => setConfirmingRenameTableOnly(false)}
              disabled={renamingTeamsTableOnly}
              className="px-2.5 py-1 text-[13px] font-mono text-[var(--adm-text-2)] hover:text-[var(--adm-text)]"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmingRenameTableOnly(true)}
            className="adm-btn"
          >
            Rename by table only (no track)
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {result.teams.map((team) => (
          <div key={team.id} className="p-3 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-mono text-[var(--adm-text)]">
                {team.name}
                {team.locked && <span className="ml-2 text-[13px] text-[var(--adm-wait)]">[locked]</span>}
                {team.trackKey && (
                  <span
                    className={`ml-2 rounded border px-1.5 py-0.5 text-[13px] ${trackTone(team.trackKey).pill}`}
                  >
                    {team.trackKey}
                  </span>
                )}
              </div>
              <div className="text-[13px] font-mono font-bold text-[var(--adm-go)]">
                {team.score.total}<span className="text-[var(--adm-muted)]">/100</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
              {typeof team.table === "number" && <span className="text-[var(--adm-wait)]">Table {team.table}</span>}
              <label htmlFor={`table-${team.id}`} className="sr-only">
                {`Set table number for ${team.name}`}
              </label>
              <input
                id={`table-${team.id}`}
                type="number"
                min={1}
                max={200}
                placeholder="Table #"
                defaultValue={team.table ?? ""}
                disabled={settingTableId === team.id}
                onBlur={(e) => {
                  const raw = e.target.value.trim()
                  const value = raw === "" ? null : Number(raw)
                  if (value !== null && (!Number.isInteger(value) || value < 1 || value > 200)) return
                  if (value === (team.table ?? null)) return
                  setTable(team.id, value)
                }}
                className="adm-input w-16"
              />
            </div>

            <div className="space-y-1">
              {team.memberIds.map((id) => (
                <div key={id} className="flex items-center justify-between gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
                  <span className="truncate">{directory.get(id)?.fullName ?? id}</span>
                  <select
                    aria-label={`Move ${directory.get(id)?.fullName ?? id}`}
                    value={team.id}
                    disabled={movingId === id}
                    onChange={(e) => {
                      const value = e.target.value
                      move(id, value === "__unassign__" ? null : value)
                    }}
                    className="adm-input shrink-0"
                  >
                    {result.teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                    <option value="__unassign__">Unassign</option>
                  </select>
                </div>
              ))}
            </div>

            {summaryByTeam.has(team.id) && (
              <p className="text-[13px] leading-relaxed text-[var(--adm-muted)] border-l-2 border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] pl-2">
                {summaryByTeam.get(team.id)!.summary}
                {summaryByTeam.get(team.id)!.source === "ai" && (
                  <span className="ml-1.5 text-[13px] font-mono text-[var(--adm-go)]">claude</span>
                )}
              </p>
            )}

            <div className="space-y-1 pt-1">
              {team.score.dimensions.map((d) => (
                <div key={d.key} className="flex items-center gap-2">
                  <span className="text-[13px] font-mono text-[var(--adm-muted)] w-28 flex-shrink-0">{DIMENSION_LABEL[d.key] ?? d.key}</span>
                  <div className="flex-1 h-1.5 bg-[var(--adm-l2)] rounded overflow-hidden">
                    <div className="h-full bg-[color-mix(in_srgb,var(--adm-go)_16%,transparent)]" style={{ width: `${Math.round(d.raw * 100)}%` }} />
                  </div>
                  <span className="text-[13px] font-mono text-[var(--adm-muted)] w-8 text-right">{Math.round(d.raw * 100)}%</span>
                </div>
              ))}
            </div>

            {team.score.penalties.length > 0 && (
              <div className="text-[13px] font-mono text-[var(--adm-fail)] space-y-0.5">
                {team.score.penalties.map((p, i) => <div key={i}>−{p.points} {p.reason}</div>)}
              </div>
            )}
          </div>
        ))}
      </div>

      {result.unassignedIds.length > 0 && (
        <div className="p-2 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded text-[13px] font-mono text-[var(--adm-text-2)] space-y-1.5">
          <span className="text-[var(--adm-muted)]">Unassigned:</span>
          {result.unassignedIds.map((id) => (
            <div key={id} className="flex items-center justify-between gap-2">
              <span className="truncate">{directory.get(id)?.fullName ?? id}</span>
              <select
                aria-label={`Add ${directory.get(id)?.fullName ?? id} to a team`}
                value=""
                disabled={movingId === id}
                onChange={(e) => {
                  if (e.target.value) move(id, e.target.value)
                }}
                className="adm-input shrink-0"
              >
                <option value="" disabled>Add to…</option>
                {result.teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {teamless.length > 0 && (
        <div className="p-2 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded text-[13px] font-mono text-[var(--adm-text-2)] space-y-2">
          <span className="text-[var(--adm-muted)]">Add a new team (people on no team — nobody is moved):</span>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {teamless.map(([id, entry]) => (
              <label key={id} className="flex items-center gap-1 text-[var(--adm-text)]">
                <input
                  type="checkbox"
                  checked={newTeamMembers.includes(id)}
                  onChange={(e) =>
                    setNewTeamMembers((ids) => (e.target.checked ? [...ids, id] : ids.filter((x) => x !== id)))
                  }
                />
                {entry.fullName}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label="New team name"
              placeholder="Team name"
              value={newTeamName}
              maxLength={120}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="adm-input"
            />
            {tracks.length > 0 && (
              <select
                aria-label="New team track"
                value={newTeamTrack}
                onChange={(e) => setNewTeamTrack(e.target.value)}
                className="adm-input"
              >
                <option value="" disabled>Track…</option>
                {tracks.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={addNewTeam}
              disabled={!canAddTeam || addingTeam}
              className="adm-btn" data-variant="primary"
            >
              {addingTeam ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              Add team
            </button>
          </div>
        </div>
      )}

      <section className="bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setFinalListOpen(!finalListIsOpen)}
          aria-expanded={finalListIsOpen}
          className="flex w-full items-center justify-between px-3 py-2 text-left"
        >
          <span className="font-mono text-[13px] text-[var(--adm-text-2)]">
            Final list
          </span>
          {finalListIsOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--adm-muted)]" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--adm-muted)]" />
          )}
        </button>

        {finalListIsOpen && (
          <div className="border-t border-[var(--adm-line)] p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
                {finalList.summary.teamCount} teams · {finalList.summary.placedCount} placed ·{" "}
                {finalList.summary.checkedInCount} checked in ·{" "}
                {finalList.summary.checkedInWithoutTeamCount} checked in without a team
              </p>
              <a
                href={`/api/admin/impact-lab/runs/${runId}/export?view=final`}
                className="adm-btn"
              >
                <Download className="w-3 h-3" />
                Download final list
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {finalList.teams.map((team) => (
                <div key={team.id} className="p-2 bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] font-mono text-[var(--adm-text)]">
                    <span>{team.name}</span>
                    {typeof team.table === "number" && (
                      <span className="text-[var(--adm-wait)]">Table {team.table}</span>
                    )}
                    {team.trackKey && (
                      <span className="text-[var(--adm-info)]">
                        {trackLabelByKey.get(team.trackKey) ?? team.trackKey}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-0.5">
                    {team.members.map((m) => (
                      <li key={m.id} className="flex items-center gap-1.5 text-[13px] font-mono text-[var(--adm-text-2)]">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${m.checkedIn ? "bg-[color-mix(in_srgb,var(--adm-go)_16%,transparent)]" : "bg-[var(--adm-l3)]"}`}
                        />
                        {m.fullName}
                        <span className="text-[var(--adm-muted)]">{m.checkedIn ? "in the room" : "not here"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div>
              <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
                Checked in, no team ({finalList.checkedInNoTeam.length})
              </p>
              <ul className="mt-1 space-y-0.5">
                {finalList.checkedInNoTeam.map((p) => (
                  <li key={p.id} className="text-[13px] font-mono text-[var(--adm-text-2)]">{p.fullName}</li>
                ))}
              </ul>
            </div>

            {/* Read-only. Accepting is the teams' job (the member dashboard
                does it); organisers just need to see who is still asking so
                they can walk the floor and place anyone nobody picked up. */}
            <div>
              <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
                Open join requests: {openJoinRequests.length}
              </p>
              <ul className="mt-1 space-y-0.5">
                {openJoinRequests.map((r) => (
                  <li key={r.id} className="text-[13px] font-mono text-[var(--adm-text-2)]">
                    {directory.get(r.participantId)?.fullName ?? r.participantId}
                    {r.trackKey && (
                      <span className="text-[var(--adm-muted)]">
                        {" "}
                        · {trackLabelByKey.get(r.trackKey) ?? r.trackKey}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
                On a team, not checked in ({finalList.onTeamNotCheckedIn.length})
              </p>
              <ul className="mt-1 space-y-0.5">
                {finalList.onTeamNotCheckedIn.map((p) => (
                  <li key={p.id} className="text-[13px] font-mono text-[var(--adm-text-2)]">{p.fullName}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <RunJudgesPanel
        runId={runId}
        initialJudges={judges}
        initialSignIn={extractJudgeSignIn(detail.result)}
        onSaved={(next) =>
          setDetail((d) => (d ? { ...d, result: { ...d.result, judges: next } } : d))
        }
        onSignInSaved={(mode) =>
          setDetail((d) => (d ? { ...d, result: { ...d.result, judgeSignIn: mode } } : d))
        }
      />
    </div>
  )
}
