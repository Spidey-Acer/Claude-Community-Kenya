import { Suspense } from "react"
import { ImpactLabDashboard } from "@/components/admin/impact-lab/ImpactLabDashboard"
import { defaultAdminCohort } from "@/lib/impact-lab/event-store"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function ImpactLabAdminPage() {
  await requireAdminSession()
  const cohort = await defaultAdminCohort()
  return (
    <div>
      <div>
        {/* ImpactLabDashboard reads useSearchParams (tab/cohort restore on
         * refresh) — Next requires a Suspense boundary around any client
         * component that does, since this page itself is a server component. */}
        <Suspense fallback={null}>
          <ImpactLabDashboard cohort={cohort} />
        </Suspense>
      </div>
    </div>
  )
}
