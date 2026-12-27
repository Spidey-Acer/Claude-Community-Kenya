import { Suspense } from "react"
import { ImpactLabDashboard } from "@/components/admin/impact-lab/ImpactLabDashboard"
import { labBand } from "@/components/admin/impact-lab/band/band-data"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { auth } from "@/auth"
import { defaultAdminCohort, resolveAdminCohort } from "@/lib/impact-lab/event-store"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function ImpactLabAdminPage({ searchParams }: { searchParams: Promise<{ cohort?: string }> }) {
  await requireAdminSession()
  const cohort = await defaultAdminCohort()
  const asked = (await searchParams).cohort ?? cohort
  const role = ((await auth())?.user as { role?: string } | undefined)?.role as UserRole
  // Not awaited: the tabs never wait for the band. A failure leaves it out.
  const band = resolveAdminCohort(asked)
    .then((resolved) => labBand(resolved, (resource, action) => hasPermission(role, resource, action), new Date()))
    .then((data) => data && { ...data, cohort: asked })
    .catch(() => null)
  return (
    <div>
      <div>
        {/* ImpactLabDashboard reads useSearchParams (tab/cohort restore on
         * refresh) — Next requires a Suspense boundary around any client
         * component that does, since this page itself is a server component. */}
        <Suspense fallback={null}>
          <ImpactLabDashboard cohort={cohort} band={band} />
        </Suspense>
      </div>
    </div>
  )
}
