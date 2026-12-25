"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, Play, RotateCcw, Sparkles, Save } from "lucide-react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Field, Toggle } from "@/components/admin/ui/Field"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet, apiSend } from "./api"
import { Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"
import type { DirectoryParticipant, MatchResponse, TeamExplanation } from "./types"
// Import path is the constants module directly (not the "@/lib/matching" barrel)
// so the client bundle gets only the constant objects, not the engine code.
import { DEFAULT_SETTINGS as ENGINE_DEFAULTS } from "@/lib/matching/constants"
// Types are erased at compile time, so importing from the types module (rather
// than the constants module) never pulls engine code into the client bundle.
import type { MatchWeightKey, MatchWeights } from "@/lib/matching/types"

interface MatchingTabProps {
  cohort: string
  onSaved: () => void
}

// Seed the form from the engine's defaults rather than re-hardcoding them here.
const DEFAULT_SETTINGS = {
  desiredTeamSize: ENGINE_DEFAULTS.desiredTeamSize,
  minTeamSize: ENGINE_DEFAULTS.minTeamSize,
  maxTeamSize: ENGINE_DEFAULTS.maxTeamSize,
  numberOfTeams: ENGINE_DEFAULTS.numberOfTeams,
  requireBuilder: ENGINE_DEFAULTS.requireBuilder,
  requirePresenter: ENGINE_DEFAULTS.requirePresenter,
  preventBeginnerOnlyTeams: ENGINE_DEFAULTS.preventBeginnerOnlyTeams,
  distributeAdvancedParticipants: ENGINE_DEFAULTS.distributeAdvancedParticipants,
  allowUnassignedParticipants: ENGINE_DEFAULTS.allowUnassignedParticipants,
  keepPreferredTogether: ENGINE_DEFAULTS.keepPreferredTogether,
  partitionByTrack: ENGINE_DEFAULTS.partitionByTrack,
  weights: ENGINE_DEFAULTS.weights,
}

type MatchTabSettings = typeof DEFAULT_SETTINGS

const STORAGE_KEY = "cck-impact-lab-match-settings"

const DIMENSION_LABEL: Record<string, string> = {
  roleCoverage: "Role coverage",
  skillBalance: "Skill diversity",
  experienceBalance: "Experience balance",
  interestAlignment: "Shared interests",
  availabilityOverlap: "Availability",
  participantPreferences: "Preferences",
}

const WEIGHT_META: { key: MatchWeightKey; label: string; description: string }[] = [
  { key: "roleCoverage", label: "Role coverage", description: "All five roles covered on each team" },
  { key: "skillBalance", label: "Skill balance", description: "Complementary, non-overlapping skills" },
  { key: "experienceBalance", label: "Experience balance", description: "Mix of levels + at least one experienced member" },
  { key: "interestAlignment", label: "Interest alignment", description: "Shared track — teams build one problem per track" },
  { key: "availabilityOverlap", label: "Availability overlap", description: "Members share committed time slots" },
  { key: "participantPreferences", label: "Participant preferences", description: "Requested teammates end up together" },
]

/**
 * Merges a stored settings object over the current defaults so old localStorage
 * payloads that predate a new field (e.g. keepPreferredTogether, weights) still
 * hydrate cleanly instead of leaving that field undefined.
 */
function mergeStoredSettings(stored: Partial<MatchTabSettings>): MatchTabSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    weights: { ...DEFAULT_SETTINGS.weights, ...(stored.weights ?? {}) },
  }
}

export function MatchingTab({ cohort, onSaved }: MatchingTabProps) {
  const [settings, setSettings] = useState<MatchTabSettings>(DEFAULT_SETTINGS)
  const [hydrated, setHydrated] = useState(false)
  const [search, setSearch] = useState("")
  const [data, setData] = useState<MatchResponse | null>(null)
  const [explanations, setExplanations] = useState<TeamExplanation[] | null>(null)
  const [generating, setGenerating] = useState(false)
  const [explaining, setExplaining] = useState(false)
  const [saving, setSaving] = useState(false)
  const [runName, setRunName] = useState("")
  const [error, setError] = useState<string | null>(null)
  /** Run created automatically at generate time; explanations get patched onto it. */
  const [autoSavedRunId, setAutoSavedRunId] = useState<string | null>(null)
  const [autoSaveNote, setAutoSaveNote] = useState<string | null>(null)
  // Whether this cohort's event has any tracks defined — drives the "Group
  // by track" toggle. Fetched from the same events list the Events tab uses;
  // an event with no tracks means the toggle is shown but disabled, since
  // there's nothing to partition by.
  const [hasTracks, setHasTracks] = useState(false)

  useEffect(() => {
    let active = true
    apiGet<{ events: { cohort: string; tracks?: unknown }[] }>("/api/admin/impact-lab/events")
      .then((data) => {
        if (!active) return
        const event = data.events.find((e) => e.cohort === cohort)
        setHasTracks(Array.isArray(event?.tracks) && event.tracks.length > 0)
      })
      .catch(() => {
        if (active) setHasTracks(false)
      })
    return () => {
      active = false
    }
  }, [cohort])

  // localStorage is read after mount — reading it during render would make the
  // server and client HTML disagree and trigger a hydration error.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        setSettings(mergeStoredSettings(JSON.parse(raw) as Partial<MatchTabSettings>))
      }
    } catch {
      // Malformed or foreign localStorage payload — fall back to defaults.
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  }, [settings, hydrated])

  const directory = useMemo(() => {
    const map = new Map<string, DirectoryParticipant>()
    data?.participants.forEach((p) => map.set(p.id, p))
    return map
  }, [data])

  const explByTeam = useMemo(() => {
    const map = new Map<string, TeamExplanation>()
    explanations?.forEach((e) => map.set(e.teamId, e))
    return map
  }, [explanations])

  // A team stays when its name, or anyone on it, matches the search.
  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    const teams = data?.result.teams ?? []
    if (!q) return teams
    return teams.filter(
      (t) => t.name.toLowerCase().includes(q) || t.memberIds.some((id) => directory.get(id)?.fullName.toLowerCase().includes(q))
    )
  }, [data, directory, search])
  const steps = useSteps(found, search)

  async function generate() {
    setGenerating(true)
    setError(null)
    setExplanations(null)
    setAutoSavedRunId(null)
    setAutoSaveNote(null)
    try {
      const res = await apiSend<MatchResponse>("/api/admin/impact-lab/match", "POST", { cohort, settings })
      setData(res)

      // Auto-save immediately: a generated result that only lives in this tab
      // is one refresh away from being lost, and the reveal needs a SAVED run.
      // Named by clock time so successive runs stay tellable apart; rename or
      // delete from the Runs tab.
      try {
        const stamp = new Date().toLocaleString("en-KE", { dateStyle: "short", timeStyle: "short" })
        const run = await apiSend<{ id: string }>("/api/admin/impact-lab/runs", "POST", {
          cohort,
          name: `Auto-save · ${stamp}`,
          settings,
          result: res.result,
        })
        setAutoSavedRunId(run.id)
        setAutoSaveNote("Saved automatically — find it in the Runs tab.")
        onSaved()
      } catch (saveError) {
        setAutoSaveNote(
          `Generated, but auto-save failed: ${saveError instanceof Error ? saveError.message : "unknown error"}. Save manually below.`
        )
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate")
    } finally {
      setGenerating(false)
    }
  }

  async function explain() {
    setExplaining(true)
    setError(null)
    try {
      const res = await apiSend<{ explanations: TeamExplanation[] }>("/api/admin/impact-lab/explain", "POST", { cohort, settings, expectedSignature: data?.signature })
      setExplanations(res.explanations)

      // Attach the writeups to the run auto-saved at generate time, so what
      // participants see on the reveal matches what's on screen here.
      if (autoSavedRunId) {
        try {
          await apiSend(`/api/admin/impact-lab/runs/${autoSavedRunId}`, "PATCH", {
            explanations: res.explanations,
          })
          setAutoSaveNote("Saved automatically, explanations attached — see the Runs tab.")
          onSaved()
        } catch {
          setAutoSaveNote("Explanations ready, but attaching them to the auto-saved run failed. Save manually below.")
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to explain")
    } finally {
      setExplaining(false)
    }
  }

  async function save() {
    if (!runName.trim()) return
    setSaving(true)
    setError(null)
    try {
      // The reviewed result and its explanations ride along so the run
      // freezes exactly what's on screen — profile edits by participants
      // between Generate and Save can no longer block the save with a 409.
      await apiSend("/api/admin/impact-lab/runs", "POST", { cohort, name: runName.trim(), settings, result: data?.result, expectedSignature: data?.signature, explanations: explanations ?? undefined })
      setRunName("")
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Panel title="Settings">
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <Num label="Desired size" value={settings.desiredTeamSize} onChange={(v) => setSettings({ ...settings, desiredTeamSize: v })} />
            <Num label="Min size" value={settings.minTeamSize} onChange={(v) => setSettings({ ...settings, minTeamSize: v })} />
            <Num label="Max size" value={settings.maxTeamSize} onChange={(v) => setSettings({ ...settings, maxTeamSize: v })} />
          </div>
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            <Rule label="Require builder" checked={settings.requireBuilder} onChange={(v) => setSettings({ ...settings, requireBuilder: v })} />
            <Rule label="Require presenter" checked={settings.requirePresenter} onChange={(v) => setSettings({ ...settings, requirePresenter: v })} />
            <Rule label="No beginner-only teams" checked={settings.preventBeginnerOnlyTeams} onChange={(v) => setSettings({ ...settings, preventBeginnerOnlyTeams: v })} />
            <Rule label="Distribute advanced" checked={settings.distributeAdvancedParticipants} onChange={(v) => setSettings({ ...settings, distributeAdvancedParticipants: v })} />
            <Rule label="Allow unassigned" checked={settings.allowUnassignedParticipants} onChange={(v) => setSettings({ ...settings, allowUnassignedParticipants: v })} />
            <Rule
              label="Keep declared teammates together"
              checked={settings.keepPreferredTogether}
              onChange={(v) => setSettings({ ...settings, keepPreferredTogether: v })}
              helper="People who named each other on the Luma form are placed as one unit"
            />
            <Rule
              label="Group by track"
              checked={settings.partitionByTrack}
              disabled={!hasTracks}
              onChange={(v) => setSettings({ ...settings, partitionByTrack: v })}
              helper={
                hasTracks
                  ? "No team spans two tracks. Define tracks under Events."
                  : "This event has no tracks (see Events), so matching runs unpartitioned"
              }
            />
          </div>

          <details className="lab-fold">
            <summary>Advanced settings</summary>
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-48">
                  <Field
                    label="Number of teams"
                    type="number"
                    min={1}
                    value={settings.numberOfTeams ?? ""}
                    placeholder="Auto"
                    help="Blank: from team size"
                    onChange={(e) => {
                      const raw = e.target.value
                      setSettings({ ...settings, numberOfTeams: raw === "" ? null : Number(raw) })
                    }}
                  />
                </div>
                <button type="button" onClick={() => setSettings(DEFAULT_SETTINGS)} className="adm-btn">
                  <RotateCcw className="h-4 w-4" /> Reset to defaults
                </button>
              </div>
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {WEIGHT_META.map(({ key, label, description }) => (
                  <WeightSlider
                    key={key}
                    id={`weight-${key}`}
                    label={label}
                    description={description}
                    value={settings.weights[key]}
                    onChange={(v) => setSettings({ ...settings, weights: { ...settings.weights, [key]: v } as MatchWeights })}
                  />
                ))}
              </div>
            </div>
          </details>

          <div className="lab-actions">
            <button type="button" onClick={generate} disabled={generating} className="adm-btn" data-variant="primary">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Generate teams
            </button>
            {data && (
              <button type="button" onClick={explain} disabled={explaining} className="adm-btn">
                {explaining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Explain with Claude
              </button>
            )}
          </div>
        </div>
      </Panel>

      {error && <Notice tone="fail">{error}</Notice>}
      {autoSaveNote && <Notice tone={autoSavedRunId ? "go" : "wait"}>{autoSaveNote}</Notice>}

      {!data && !generating && <EmptyState message="No teams generated on this screen yet. Set the rules, then generate." />}

      {data && (
        <>
          <p className="lab-meta">
            <span><b>{data.result.teams.length}</b> teams</span>
            <span>average score <b>{data.result.averageScore}</b> of 100</span>
            {data.result.unassignedIds.length > 0 && <span data-tone="wait">{data.result.unassignedIds.length} unassigned</span>}
          </p>
          <div className="lab-actions">
            <input aria-label="Run name" value={runName} onChange={(e) => setRunName(e.target.value)} placeholder="Run name" className="adm-input flex-1 md:max-w-xs" />
            <button type="button" onClick={save} disabled={saving || !runName.trim()} className="adm-btn">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save run
            </button>
          </div>

          {data.result.warnings.length > 0 && (
            <Notice tone="wait">
              {data.result.warnings.map((w, i) => <div key={i}>{w}</div>)}
            </Notice>
          )}

          <FilterBar search={search} onSearch={setSearch} placeholder="Team or person name" onClear={() => setSearch("")} />
          {found.length === 0 && <EmptyState kind="nomatch" message="No team or person matches that." />}

          <div className="lab-grid">
            {steps.visible.map((team) => {
              const expl = explByTeam.get(team.id)
              return (
                <Panel key={team.id} title={team.name}>
                  <div className="space-y-3">
                    <p className="lab-meta">
                      <span><b>{team.score.total}</b> of 100</span>
                      {team.locked && <span data-tone="wait">Locked</span>}
                      {team.trackKey && <span data-tone="info">{team.trackKey}</span>}
                    </p>

                    <ul>
                      {team.memberIds.map((id) => {
                        const p = directory.get(id)
                        const role = expl?.suggestedInternalRoles?.[id]
                        return (
                          <li key={id} className="lab-person">
                            <div>
                              <strong>{p?.fullName ?? id}</strong>
                              <small>{role ?? p?.primaryRole}{p ? ` · ${p.experienceLevel.toLowerCase()}` : ""}</small>
                            </div>
                          </li>
                        )
                      })}
                    </ul>

                    <div className="space-y-1">
                      {team.score.dimensions.map((d) => (
                        <div key={d.key} className="flex items-center gap-2 text-[13px] text-[var(--adm-muted)]">
                          <span className="w-36 flex-shrink-0">{DIMENSION_LABEL[d.key]}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded bg-[var(--adm-l3)]">
                            <div className="h-full bg-[var(--adm-go)]" style={{ width: `${Math.round(d.raw * 100)}%` }} />
                          </div>
                          <span className="w-10 text-right font-mono">{Math.round(d.raw * 100)}%</span>
                        </div>
                      ))}
                    </div>

                    {team.score.penalties.length > 0 && (
                      <div data-tone="fail" className="text-[13px]">
                        {team.score.penalties.map((p, i) => <div key={i}>-{p.points} {p.reason}</div>)}
                      </div>
                    )}

                    {expl && (
                      <div className="space-y-1.5 border-t border-[var(--adm-line)] pt-2 text-sm text-[var(--adm-text-2)]">
                        <p>{expl.summary}</p>
                        {expl.suggestedProjectDirection && <p data-tone="info">{expl.suggestedProjectDirection}</p>}
                        {expl.source === "deterministic" && <p className="text-[13px] text-[var(--adm-muted)]">(deterministic summary)</p>}
                      </div>
                    )}
                  </div>
                </Panel>
              )
            })}
          </div>
          <ShowMore {...steps} />

          {data.result.unassignedIds.length > 0 && (
            <Panel title="Unassigned">
              <p className="text-sm text-[var(--adm-text-2)]">
                {data.result.unassignedIds.map((id) => directory.get(id)?.fullName ?? id).join(", ")}
              </p>
            </Panel>
          )}
        </>
      )}
    </div>
  )
}

function Num({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  // A cleared field stays empty instead of turning into a 0 to type around.
  return <Field label={label} type="number" inputMode="numeric" value={value || ""} onChange={(e) => onChange(Number(e.target.value))} />
}

function Rule({
  label,
  checked,
  onChange,
  helper,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  helper?: string
  disabled?: boolean
}) {
  return (
    <div>
      <Toggle label={label} checked={checked} disabled={disabled} onChange={onChange} />
      {helper && <p className="text-[13px] text-[var(--adm-muted)]">{helper}</p>}
    </div>
  )
}

function WeightSlider({
  id,
  label,
  description,
  value,
  onChange,
}: {
  id: string
  label: string
  description: string
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label htmlFor={id} className="text-[13px] font-mono text-[var(--adm-muted)]">{label}</label>
        <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{value.toFixed(1)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={5}
        step={0.1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value}
        aria-valuetext={value.toFixed(1)}
        className="h-11 w-full accent-[var(--adm-go)]"
      />
      <p className="text-[13px] font-mono text-[var(--adm-muted)]">{description}</p>
    </div>
  )
}
