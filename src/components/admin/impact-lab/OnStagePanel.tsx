"use client"

/**
 * The organiser's stage control: which team is presenting right now.
 *
 * Whoever runs the desk during demos sets this, and it lands on two screens
 * at once — every judge's scorecard pins and glows that team, and the team's
 * own dashboard tells them they are up. The alternative it replaces is a
 * microphone and thirty-six judges scrolling for the right table.
 *
 * Deliberately polls nothing. This is the surface that WRITES the value, so
 * the only reader that could disagree with it is another organiser's tab, and
 * a refetch after each action is enough for a control one person operates.
 *
 * Two reads on mount, both already-existing admin endpoints: the judging
 * payload for the team list (it is the only one carrying table number and
 * project name together, plus the final run's id), and the run itself for the
 * stored `onStage`.
 */

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import type { JudgeTeamRow } from "@/lib/impact-lab/judge-team"
import { extractOnStage, type OnStage } from "@/lib/impact-lab/roster"
import { Select } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet, apiSend } from "./api"

/** The slice of the judging payload this panel reads. */
interface JudgingPayload {
  teams: JudgeTeamRow[]
  /** Null until a run is marked final — nothing can go on stage before then. */
  finalRunId: string | null
}

/** The slice of the run payload this panel reads. */
interface RunPayload {
  result: unknown
}

/**
 * How a team is named in the picker: the table number leads, because that is
 * what the desk is looking at, then the project name if the team filed one and
 * the team name if they did not.
 */
function teamLabel(team: JudgeTeamRow): string {
  const name = team.submission?.projectName ?? team.teamName
  return team.table === null ? name : `Table ${team.table} · ${name}`
}

/** Table order, unnumbered teams last — the order the room is worked in. */
function byTable(a: JudgeTeamRow, b: JudgeTeamRow): number {
  if (a.table === b.table) return 0
  if (a.table === null) return 1
  if (b.table === null) return -1
  return a.table - b.table
}

/**
 * The team at the next table up from the one on stage, skipping empty tables
 * and teams with no number.
 *
 * With nothing on stage yet this is the first numbered table with members, so
 * "Next table" is also how the first pitch of the evening is started. Returns
 * null at the end of the run, which disables the button rather than wrapping
 * back to table 1 — the desk finishing the last pitch does not want to put the
 * first team back on stage by reflex.
 */
export function nextTableTeam(
  teams: JudgeTeamRow[],
  currentTeamId: string | null
): JudgeTeamRow | null {
  const eligible = teams
    .filter((team) => team.table !== null && team.memberCount > 0)
    .sort(byTable)
  const current = currentTeamId
    ? (teams.find((team) => team.teamId === currentTeamId) ?? null)
    : null
  const currentTable = current?.table ?? null
  if (currentTable === null) return eligible[0] ?? null
  return eligible.find((team) => (team.table as number) > currentTable) ?? null
}

export function OnStagePanel({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<JudgeTeamRow[]>([])
  const [runId, setRunId] = useState<string | null>(null)
  const [onStage, setOnStage] = useState<OnStage | null>(null)
  const [choice, setChoice] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const judging = await apiGet<JudgingPayload>(
        `/api/admin/impact-lab/judging?cohort=${encodeURIComponent(cohort)}`
      )
      setTeams(judging.teams)
      setRunId(judging.finalRunId)
      if (judging.finalRunId) {
        const run = await apiGet<RunPayload>(
          `/api/admin/impact-lab/runs/${judging.finalRunId}`
        )
        setOnStage(extractOnStage(run.result))
      } else {
        setOnStage(null)
      }
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load the stage")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  /**
   * Write the stage and reload. `teamId: null` clears it. Every action goes
   * through here so there is one place that refetches, and so a failure leaves
   * the panel showing what the server actually holds rather than an optimistic
   * guess about a value judges are reading off their screens.
   */
  async function put(teamId: string | null) {
    if (!runId) return
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        onStage: { teamId },
      })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to change the stage")
    } finally {
      setBusy(false)
    }
  }

  const currentTeam = onStage
    ? (teams.find((team) => team.teamId === onStage.teamId) ?? null)
    : null
  const upNext = nextTableTeam(teams, onStage?.teamId ?? null)
  const sorted = [...teams].sort(byTable)

  return (
    <Panel title="On stage">
      <div className="space-y-3">
        {loading ? (
          <div role="status" aria-label="Loading">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--adm-muted)]" />
          </div>
        ) : !runId ? (
          <p className="lab-note">No final run yet. Mark a run final before putting a team on stage.</p>
        ) : (
          <>
            {currentTeam ? (
              <p className="lab-stage-name">{teamLabel(currentTeam)}</p>
            ) : onStage ? (
              // The stored id names nothing in this run: a team dropped after
              // it went on stage. Say so rather than rendering an empty name.
              <p className="lab-warn">On stage is a team that is no longer in this run. Clear it.</p>
            ) : (
              <p className="lab-stage-name">Nobody is on stage</p>
            )}

            <div className="lab-stage-actions">
              <button
                type="button"
                onClick={() => upNext && void put(upNext.teamId)}
                disabled={busy || !upNext}
                title={upNext ? `Next: ${teamLabel(upNext)}` : "No further table with members"}
                className="adm-btn"
                data-variant="primary"
              >
                Next table{upNext ? ` (${upNext.table})` : ""}
              </button>
              <button type="button" onClick={() => void put(null)} disabled={busy || !onStage} className="adm-btn">
                Clear
              </button>
              {busy && <Loader2 className="h-4 w-4 animate-spin text-[var(--adm-muted)]" />}
            </div>

            <div className="lab-actions items-end">
              <div className="min-w-0 flex-[1_1_220px]">
                <Select
                  label="Team to put on stage"
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                  options={[
                    { value: "", label: "Pick a team…" },
                    ...sorted.map((team) => ({ value: team.teamId, label: teamLabel(team) })),
                  ]}
                />
              </div>
              <button type="button" onClick={() => void put(choice)} disabled={busy || !choice} className="adm-btn">
                Put on stage
              </button>
            </div>
          </>
        )}

        {error && (
          <div role="alert" className="lab-alert">
            <span>{error}</span>
            <button type="button" className="adm-btn" onClick={() => void load()}>
              Reload
            </button>
          </div>
        )}
      </div>
    </Panel>
  )
}
