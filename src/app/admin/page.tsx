import { cookies } from "next/headers"
import Link from "next/link"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { DashboardFailed } from "@/components/admin/ui/DashboardFailed"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { settle } from "@/components/admin/ui/settle"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { getActivity, getCommunity, getLabs, getLog, getSeason, getWaiting, PULSE_WEEKS } from "@/components/admin/ui/dashboard-data"
import { AgeMatrix } from "@/components/admin/ui/instruments/AgeMatrix"
import { AreaTrend } from "@/components/admin/ui/instruments/AreaTrend"
import { Dial } from "@/components/admin/ui/instruments/Dial"
import { ageCounts, pulseWeeks } from "@/components/admin/ui/instruments/math"
import { POWER_COOKIE } from "@/components/admin/ui/instruments/power"
import { PowerOn } from "@/components/admin/ui/instruments/PowerOn"
import { PulseGrid } from "@/components/admin/ui/instruments/PulseGrid"
import { Readout } from "@/components/admin/ui/instruments/Readout"
import type { Can } from "@/components/admin/ui/nav"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { eventDayEAT } from "@/lib/event-dates"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"

export const dynamic = "force-dynamic"

const LOG_TIME = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

/** The oldest rows shown before "Show all". */
const SHOWN = 5

type Waiting = Awaited<ReturnType<typeof getWaiting>>

function WaitingRows({ items }: { items: Waiting }) {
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

/** One matrix row per kind that has something waiting, oldest kind first. */
function byKind(items: Waiting, now: Date) {
  return [...new Set(items.map((i) => i.kind))].map((kind) => {
    const of = items.filter((i) => i.kind === kind)
    return {
      label: kind,
      // The list page: a row's own address without its record id.
      href: of[0].href.split("/").slice(0, 3).join("/"),
      counts: ageCounts(of.map((i) => i.since), now),
    }
  })
}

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
  const next = season.ok ? season.value?.next : null
  const people = community.ok ? community.value : null
  const members = people?.members ?? null
  const counts = [
    { label: "Newsletter subscribers", value: people?.newsletter ?? null },
    { label: "Published posts", value: people?.posts ?? null, href: "/admin/community" },
    { label: "Reactions", value: people?.reactions ?? null },
  ].filter((c): c is { label: string; value: number; href?: string } => c.value !== null)

  return (
    <>
      <AdminHeader title="Dashboard" />
      <PowerOn />
      <div className="adm-content">
        <div className="adm-room" data-power={power ? "" : undefined}>
          {(!season.ok || season.value) && (
            <div className="adm-room-dial grid">
              <Panel title="Season">
                {!season.ok ? (
                  <DashboardFailed what="The season" />
                ) : (
                  <div className="grid gap-3">
                    <Dial
                      events={season.value!.events}
                      now={now}
                      capacity={next?.capacity ? { guests: next._count.guests, of: next.capacity } : null}
                    />
                    {next ? (
                      <div className="adm-next">
                        <p className="flex flex-wrap items-center justify-center gap-2">
                          <span className="adm-row-title">{next.title}</span>
                          <StatusBadge status={next.status} />
                        </p>
                        <p className="adm-row-sub">{formatDate(eventDayEAT(next.date))} · {next.venue}, {next.city}</p>
                        <p className="adm-row-sub">
                          {next.capacity ? `${next._count.guests} of ${next.capacity} places taken` : `${next._count.guests} guests loaded`}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                          <Link href={`/admin/events/${next.id}`} className="adm-btn" data-variant="primary">Open event</Link>
                          {next._count.impactLabCohorts > 0 && can("impact-lab", "view") && (
                            <Link href="/admin/impact-lab?tab=checkin" className="adm-btn">Check-in</Link>
                          )}
                        </div>
                      </div>
                    ) : (
                      <EmptyState message="No event is coming up." />
                    )}
                  </div>
                )}
              </Panel>
            </div>
          )}

          <div className="adm-room-wait grid">
            <Panel title="Waiting for you" flush>
              {!waiting.ok ? (
                <DashboardFailed what="The waiting list" />
              ) : waiting.value.length === 0 ? (
                <EmptyState message="Nothing is waiting for you." />
              ) : (
                <>
                  <div className="px-2 pb-2">
                    <AgeMatrix label="Waiting by kind and age" rows={byKind(waiting.value, now)} />
                  </div>
                  <WaitingRows items={waiting.value.slice(0, SHOWN)} />
                  {waiting.value.length > SHOWN && (
                    <details className="adm-more">
                      <summary>Show all {waiting.value.length}</summary>
                      <WaitingRows items={waiting.value.slice(SHOWN)} />
                    </details>
                  )}
                </>
              )}
            </Panel>
          </div>

          {(!community.ok || members !== null || counts.length > 0) && (
            <div className="adm-room-people grid">
              <Panel title="Community">
                {!community.ok ? (
                  <DashboardFailed what="The community figures" />
                ) : (
                  <div className="grid gap-4">
                    {members && (
                      <Readout label="Members" value={members[members.length - 1].total}>
                        <AreaTrend
                          label="Members by month"
                          unit="members"
                          empty="No members yet."
                          points={members.map((m) => ({ label: m.label, value: m.total, note: `${m.added} new` }))}
                        />
                      </Readout>
                    )}
                    {counts.map((c) => (
                      <Readout key={c.label} label={c.label} value={c.value} href={c.href} />
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          )}

          {(!labs.ok || labs.value) && (
            <div className="adm-room-labs grid">
              <Panel title="Impact Labs" flush>
                {!labs.ok ? (
                  <DashboardFailed what="The labs" />
                ) : !labs.value?.length ? (
                  <EmptyState message="No lab has been set up yet." />
                ) : (
                  <ul className="adm-labs">
                    {labs.value.map((lab) => (
                      <li key={lab.cohort}>
                        <p className="flex flex-wrap items-center gap-2">
                          <Link href="/admin/impact-lab" className="adm-link">{lab.name}</Link>
                          <StatusBadge status={lab.status} />
                        </p>
                        <dl>
                          <div>
                            <dt>Registered</dt>
                            <dd>{lab.registered}</dd>
                          </div>
                          <div>
                            <dt>Checked in</dt>
                            <dd>
                              {lab.checkedIn} <small>of {lab.registered}</small>
                            </dd>
                            <dd className="adm-bar-track" aria-hidden="true">
                              {lab.checkedIn > 0 && <span style={{ width: `${(lab.checkedIn / lab.registered) * 100}%` }} />}
                            </dd>
                          </div>
                          <div>
                            <dt>Projects</dt>
                            <dd>{lab.projects}</dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}

          {(!activity.ok || activity.value) && (
            <div className="adm-room-pulse grid">
              <Panel title="Activity">
                {!activity.ok ? (
                  <DashboardFailed what="The activity" />
                ) : (
                  <PulseGrid label="Admin changes" unit={["admin change", "admin changes"]} weeks={pulseWeeks(activity.value!, now, PULSE_WEEKS)} />
                )}
              </Panel>
            </div>
          )}

          {(!log.ok || log.value) && (
            <div className="adm-room-log grid">
              <Panel title="Log" flush>
                {!log.ok ? (
                  <DashboardFailed what="The log" />
                ) : !log.value?.length ? (
                  <EmptyState message="No activity recorded yet." />
                ) : (
                  <ul className="adm-log">
                    {log.value.map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.createdAt.toISOString()}>{LOG_TIME.format(entry.createdAt)}</time>
                        <span>{entry.userName ?? "system"}: {entry.action.toLowerCase()} {entry.entity.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
