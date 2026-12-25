import Link from "next/link"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Panel } from "@/components/admin/ui/Panel"
import { StatTile } from "@/components/admin/ui/StatTile"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { getFigures, getLog, getNextEvent, getWaiting } from "@/components/admin/ui/dashboard-data"
import type { Can } from "@/components/admin/ui/nav"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"

export const dynamic = "force-dynamic"

const LOG_TIME = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "2-digit", month: "short" })

const SHOWN = 8

function WaitingRows({ items }: { items: Awaited<ReturnType<typeof getWaiting>> }) {
  return (
    <ul className="adm-rows">
      {items.map((item) => (
        <li key={`${item.kind}-${item.id}`}>
          <Link href={item.href} className="adm-row" data-heat={item.heat}>
            <span className="adm-row-main">
              <span className="adm-row-title">{item.title}</span>
              <span className="adm-row-sub">{item.kind} · {item.detail}</span>
            </span>
            <span className="adm-row-end" aria-label={`waiting ${item.age}`}>{item.age}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function AdminDashboard() {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string }).role as UserRole
  const can: Can = (resource, action) => hasPermission(role, resource, action)
  const now = new Date()
  const [waiting, next, figures, log] = await Promise.all([
    getWaiting(can, now),
    getNextEvent(now),
    getFigures(can, now),
    getLog(can),
  ])

  return (
    <>
      <AdminHeader title="Dashboard" />
      <div className="adm-content">
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel title="Waiting for you" flush>
            {waiting.length === 0 ? (
              <EmptyState message="Nothing is waiting for you." />
            ) : (
              <>
                <WaitingRows items={waiting.slice(0, SHOWN)} />
                {waiting.length > SHOWN && (
                  <details className="adm-more">
                    <summary>Show all {waiting.length}</summary>
                    <WaitingRows items={waiting.slice(SHOWN)} />
                  </details>
                )}
              </>
            )}
          </Panel>

          <div className="grid min-w-0 content-start gap-4">
            <Panel title="Next event">
              {next ? (
                <div className="grid gap-3">
                  <div className="flex items-end justify-between gap-3">
                    <span className="adm-stat-figure" data-tone={next.date.getTime() - now.getTime() < 86_400_000 ? "fail" : "wait"}>{next.days <= 0 ? "Today" : `${next.days} ${next.days === 1 ? "day" : "days"}`}</span>
                    <StatusBadge status={next.status} />
                  </div>
                  <div>
                    <p className="adm-row-title">{next.title}</p>
                    <p className="adm-row-sub">{formatDate(next.date.toISOString())} · {next.venue}, {next.city}</p>
                    <p className="adm-row-sub">{next._count.guests} guests loaded</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/events/${next.id}`} className="adm-btn" data-variant="primary">Open event</Link>
                    {next._count.impactLabCohorts > 0 && can("impact-lab", "view") && (
                      <Link href="/admin/impact-lab?tab=checkin" className="adm-btn">Check-in</Link>
                    )}
                  </div>
                </div>
              ) : (
                <EmptyState message="No event is coming up." />
              )}
            </Panel>

            <div className="grid grid-cols-2 gap-3">
              {figures.map((f) => (
                <StatTile key={f.label} label={f.label} value={f.value} href={f.href} weeks={f.weeks} series={f.series} note={`${f.recent} in 8 weeks`} />
              ))}
            </div>

            {log && (
              <Panel title="Log" flush>
                {log.length === 0 ? (
                  <EmptyState message="No activity recorded yet." />
                ) : (
                  <ul className="adm-log">
                    {log.map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.createdAt.toISOString()}>{LOG_TIME.format(entry.createdAt)}</time>
                        <span>{entry.userName ?? "system"}: {entry.action.toLowerCase()} {entry.entity.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
