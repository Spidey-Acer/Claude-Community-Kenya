import { JudgeDashboard } from "./JudgeDashboard"
import { defaultAdminCohort } from "@/lib/impact-lab/event-store"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function ImpactLabJudgePage() {
  await requireAdminSession()
  const cohort = await defaultAdminCohort()
  return (
    <JudgeDashboard initialCohort={cohort} />
  )
}
