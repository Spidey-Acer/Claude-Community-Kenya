"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Info } from "lucide-react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { CohortSelector } from "./CohortSelector"
import { useCohorts } from "./useCohorts"
import { ParticipantsTab } from "./ParticipantsTab"
import { MatchingTab } from "./MatchingTab"
import { RunsTab } from "./RunsTab"
import { TeamsTab } from "./TeamsTab"
import { SubmissionsTab } from "./SubmissionsTab"
import { CheckInTab } from "./CheckInTab"
import { LeaderboardTab } from "./LeaderboardTab"
import { JudgesTab } from "./JudgesTab"
import { FinalsTab } from "./FinalsTab"
import { ResultsTab } from "./ResultsTab"
import { RubricTab } from "./RubricTab"
import { EventsTab } from "./EventsTab"
import { CardsTab } from "./CardsTab"
import { type Tab, tabFromQuery } from "./tabUrl"
import { LAST_TAB_KEY, openingTab, PHASES, phaseOf } from "./phases"
import { useWaiting } from "./useWaiting"
import "./lab.css"

/**
 * `initialCohort` seeds the selector — the server passes the admin default
 * cohort so the page opens on the live event, but the organiser can switch
 * to any cohort the system knows about without a redeploy.
 */
export function ImpactLabDashboard({ cohort: initialCohort }: { cohort: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [cohort, setCohortState] = useState(() => searchParams.get("cohort") ?? initialCohort)
  const [tab, setTabState] = useState<Tab>(() => tabFromQuery(searchParams.get("tab")))
  // Bumped when a run is saved so the Runs tab reloads.
  const [runsKey, setRunsKey] = useState(0)

  const { cohorts, loading: cohortsLoading, error: cohortsError } = useCohorts()

  // Replaces (never pushes) so tab/cohort switches don't spam browser
  // history, and never scrolls — this only updates the query string.
  const updateQuery = useCallback(
    (next: { tab?: Tab; cohort?: string }) => {
      const params = new URLSearchParams(searchParams.toString())
      if (next.tab !== undefined) params.set("tab", next.tab)
      if (next.cohort !== undefined) params.set("cohort", next.cohort)
      router.replace(`?${params.toString()}`, { scroll: false })
    },
    [router, searchParams]
  )

  const setTab = useCallback(
    (next: Tab) => {
      setTabState(next)
      window.localStorage.setItem(LAST_TAB_KEY, next)
      updateQuery({ tab: next })
    },
    [updateQuery]
  )

  const setCohort = useCallback(
    (next: string) => {
      setCohortState(next)
      updateQuery({ cohort: next })
    },
    [updateQuery]
  )

  // Mount-only: a freshly opened link (no `?tab=`/`?cohort=` yet) gets both
  // written in immediately, so the URL a user copies from here already
  // restores this exact view — not just views reached by switching tabs.
  useEffect(() => {
    if (searchParams.has("tab") && searchParams.has("cohort")) return
    const params = new URLSearchParams(searchParams.toString())
    const opening = openingTab(params.get("tab"), window.localStorage.getItem(LAST_TAB_KEY), tabFromQuery)
    setTabState(opening)
    if (!params.has("tab")) params.set("tab", opening)
    if (!params.has("cohort")) params.set("cohort", cohort)
    router.replace(`?${params.toString()}`, { scroll: false })
    // Mount-only by design — re-running on every tab/cohort change would
    // fight the explicit setTab/setCohort writes above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Only trust "not live" once the list has actually loaded — before that,
  // `cohorts` is empty and every cohort would look inactive.
  const selectedSummary = cohorts.find((c) => c.cohort === cohort)
  const isArchiveView = !cohortsLoading && !cohortsError && selectedSummary != null && !selectedSummary.isActive

  const waiting = useWaiting(cohort, tab)
  const phase = phaseOf(tab)
  const current = PHASES.find((p) => p.key === phase) ?? PHASES[0]

  return (
    <div className="space-y-4">
      <PageHeader title="Impact Lab" description={`Everything here reads and writes the event ${cohort}.`} />

      <CohortSelector
        cohorts={cohorts}
        loading={cohortsLoading}
        error={cohortsError}
        selected={cohort}
        onChange={setCohort}
      />

      {isArchiveView && (
        <div role="status" className="flex items-start gap-2 rounded border border-[var(--adm-wait)] p-3 text-sm text-[var(--adm-wait)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Viewing <span className="font-semibold">{cohort}</span>, not the live event. Admin actions here still
            write to it; participants aren&apos;t interacting with it any more.
          </span>
        </div>
      )}

      <nav className="space-y-2" aria-label="Phase of the night">
        <div className="lab-phases">
          {PHASES.map((p) => (
            <button key={p.key} type="button" className="lab-phase" aria-pressed={p.key === phase} onClick={() => p.key !== phase && setTab(p.tabs[0].key)}>
              {p.label}
              {waiting[p.key] ? (
                <span className="adm-count" title={`${waiting[p.key]} waiting`}>{waiting[p.key]}</span>
              ) : null}
            </button>
          ))}
        </div>
        {current.tabs.length > 1 && (
          <div className="lab-subtabs">
            {current.tabs.map((t) => (
              <button key={t.key} type="button" aria-current={t.key === tab ? "page" : undefined} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </nav>

      {/*
       * Keyed on `cohort` so every tab's fetched rows, form drafts, and
       * selection state fully remount on a switch — the simplest way to
       * guarantee nothing from the previous cohort (a stale leaderboard, a
       * half-filled participant form) can survive onto the new one.
       */}
      <div key={cohort} className="space-y-5">
        {tab === "events" && <EventsTab />}
        {tab === "participants" && <ParticipantsTab cohort={cohort} />}
        {tab === "matching" && (
          <MatchingTab
            cohort={cohort}
            onSaved={() => {
              setRunsKey((k) => k + 1)
              setTab("runs")
            }}
          />
        )}
        {tab === "runs" && <RunsTab cohort={cohort} refreshKey={runsKey} />}
        {tab === "teams" && <TeamsTab cohort={cohort} />}
        {tab === "submissions" && <SubmissionsTab cohort={cohort} />}
        {tab === "checkin" && <CheckInTab cohort={cohort} />}
        {tab === "rubric" && <RubricTab cohort={cohort} />}
        {tab === "leaderboard" && <LeaderboardTab cohort={cohort} />}
        {tab === "judges" && <JudgesTab cohort={cohort} />}
        {tab === "finals" && <FinalsTab cohort={cohort} />}
        {tab === "results" && <ResultsTab cohort={cohort} />}
        {tab === "cards" && <CardsTab cohort={cohort} />}
      </div>
    </div>
  )
}
