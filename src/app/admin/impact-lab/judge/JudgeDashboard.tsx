"use client"

import { useState } from "react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { CohortDetails, CohortSelector } from "@/components/admin/impact-lab/CohortSelector"
import { useCohorts } from "@/components/admin/impact-lab/useCohorts"
import { JudgeScoringScreen } from "./JudgeScoringScreen"
import "@/components/admin/impact-lab/lab.css"

/**
 * Cohort-aware wrapper around the judge scoring screen. Before this, the
 * page hardcoded a single default cohort, so an organiser judging a past
 * event (or re-checking a past event's scores) had no way to get there.
 *
 * `JudgeScoringScreen`'s own `load` callback already depends on its `cohort`
 * prop, so switching the selection here is all that's needed — it refetches
 * on its own, no remount required.
 */
export function JudgeDashboard({ initialCohort }: { initialCohort: string }) {
  const [cohort, setCohort] = useState(initialCohort)
  const { cohorts, loading, error } = useCohorts()

  return (
    <div className="adm-content">
      <div className="lab-top space-y-2">
        <PageHeader
          title="Judge scoring"
          action={<CohortSelector cohorts={cohorts} loading={loading} error={error} selected={cohort} onChange={setCohort} />}
        />
        <CohortDetails cohorts={cohorts} loading={loading} error={error} selected={cohort} />
      </div>
      <JudgeScoringScreen key={cohort} cohort={cohort} />
    </div>
  )
}
