"use client"

import { useEffect, useState } from "react"
import { Loader2, Save } from "lucide-react"
import { apiGet, apiSend } from "../api"
import { JudgingData } from "./shared"

/**
 * The organiser's own door count (e.g. read off Luma), entered once and
 * stored on the cohort's final run — see `handleSetCheckedIn` in
 * `runs/[id]/route.ts`. Every export then reads it automatically (see
 * `results/export/route.ts`'s `checkedInRecorded` resolution), so a report
 * generated weeks later still carries the right figure without an operator
 * having to remember `?checkedIn=70` in the URL.
 *
 * Two check-in systems ran at once at AI Mashinani 02 (2 Sep 2026) and
 * neither saw everyone in the room — the platform's own self-service
 * check-in only counts someone who tapped its own link, so it undercounts a
 * room where people walk in and start building without opening the site.
 */
export function CheckedInField({ cohort }: { cohort: string }) {
  const [runId, setRunId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const judging = await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`)
        if (cancelled) return
        setRunId(judging.finalRunId)
        if (judging.finalRunId) {
          const run = await apiGet<{ checkedInRecorded: number | null }>(
            `/api/admin/impact-lab/runs/${judging.finalRunId}`
          )
          if (!cancelled) {
            setValue(run.checkedInRecorded === null ? "" : String(run.checkedInRecorded))
          }
        }
        setLoadError(null)
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : "Could not load the door count.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  async function save() {
    if (!runId) return
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        checkedInRecorded: value.trim() === "" ? null : Number(value),
      })
      setSaved(true)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save the door count.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="mx-auto h-4 w-4 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {loadError}
      </div>
    )
  }

  if (!runId) {
    return (
      <p className="text-[13px] font-mono text-[var(--adm-muted)]">
        Mark a run final to record a door count.
      </p>
    )
  }

  return (
    <div className="space-y-2 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4">
      <label htmlFor="checked-in-recorded" className="block">
        <span className="text-[13px] font-mono font-semibold text-[var(--adm-text)]">
          Checked in at the door (Luma)
        </span>
        <span className="mt-1 block text-[13px] font-mono leading-relaxed text-[var(--adm-text-2)]">
          The platform&apos;s own self-service check-in under-counts a room where people
          walk in and start building without opening the site — this is the number that
          goes on public artefacts.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="checked-in-recorded"
          type="number"
          min={0}
          step={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setSaved(false)
          }}
          placeholder="e.g. 70"
          className="adm-input w-32"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="adm-btn" data-variant="primary"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && !saveError && (
          <span className="text-[13px] font-mono text-[var(--adm-go)]">Saved.</span>
        )}
        {saveError && (
          <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
            {saveError}
          </span>
        )}
      </div>
    </div>
  )
}
