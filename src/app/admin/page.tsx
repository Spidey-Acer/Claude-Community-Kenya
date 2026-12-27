import { cookies } from "next/headers"
import { DashboardView } from "@/components/admin/ui/DashboardView"
import { getActivity, getCommunity, getLabs, getLog, getSeason, getWaiting } from "@/components/admin/ui/dashboard-data"
import { POWER_COOKIE } from "@/components/admin/ui/instruments/power"
import type { Can } from "@/components/admin/ui/nav"
import { settle } from "@/components/admin/ui/settle"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { hasPermission, type UserRole } from "@/lib/rbac"

export const dynamic = "force-dynamic"

export default async function AdminDashboard() {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string }).role as UserRole
  const can: Can = (resource, action) => hasPermission(role, resource, action)
  const now = new Date()
  // The draw-in plays once per browser session.
  const power = !(await cookies()).has(POWER_COOKIE)
  // Each panel fails on its own: one bad query must not take the dashboard down.
  const [waiting, season, community, labs, activity, log] = await Promise.all([
    settle(getWaiting(can, now)),
    settle(getSeason(can, now)),
    settle(getCommunity(can, now)),
    settle(getLabs(can)),
    settle(getActivity(can, now)),
    settle(getLog(can)),
  ])

  return (
    <DashboardView
      now={now}
      power={power}
      labCheckIn={can("impact-lab", "view")}
      waiting={waiting}
      season={season}
      community={community}
      labs={labs}
      activity={activity}
      log={log}
    />
  )
}
