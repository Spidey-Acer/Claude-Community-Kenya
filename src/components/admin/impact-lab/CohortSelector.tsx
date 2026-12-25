"use client"

import { Loader2 } from "lucide-react"
import { Notice } from "./Notice"

/** One entry from `GET /api/admin/impact-lab/cohorts` — mirrors the route's response shape. */
export interface CohortSummary {
  cohort: string
  participantCount: number
  runCount: number
  hasFinalRun: boolean
  latestRunName: string | null
  latestRunAt: string | null
  isActive: boolean
}

interface CohortSelectorProps {
  cohorts: CohortSummary[]
  loading: boolean
  error: string | null
  selected: string
  onChange: (cohort: string) => void
}

/** The event switcher that sits beside the page title. */
export function CohortSelector({ cohorts, loading, error, selected, onChange }: CohortSelectorProps) {
  if (loading) return <Loader2 className="h-4 w-4 animate-spin text-[var(--adm-muted)]" aria-label="Loading events" />
  if (error) return <span role="alert" data-tone="fail" className="text-[13px]">{error}</span>
  return (
    <select aria-label="Event" value={selected} onChange={(e) => onChange(e.target.value)} className="adm-input">
      {cohorts.map((c) => (
        <option key={c.cohort} value={c.cohort}>
          {c.cohort} · {c.participantCount} {c.participantCount === 1 ? "person" : "people"}
          {c.isActive ? " (live)" : ""}
        </option>
      ))}
    </select>
  )
}

/** The rest about the chosen event, folded under the header. */
export function CohortDetails({ cohorts, loading, error, selected }: Omit<CohortSelectorProps, "onChange">) {
  const current = cohorts.find((c) => c.cohort === selected)
  if (loading || error || !current) return null
  return (
    <details className="lab-fold">
      <summary>
        {current.isActive ? <span data-tone="go">Live event</span> : <span data-tone="wait">Archive, not the live event</span>}
        <span>
          {current.runCount} run{current.runCount === 1 ? "" : "s"}
          {current.hasFinalRun ? ", final set" : ""}
        </span>
      </summary>
      {current.isActive ? (
        <p className="text-sm text-[var(--adm-text-2)]">
          {current.cohort}: {current.participantCount} on the list.
        </p>
      ) : (
        <Notice tone="wait">
          Viewing <strong>{current.cohort}</strong>, not the live event. Admin actions here still write to it;
          participants aren&apos;t interacting with it any more.
        </Notice>
      )}
    </details>
  )
}
