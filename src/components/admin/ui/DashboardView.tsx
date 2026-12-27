import Link from "next/link"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { eventDayEAT } from "@/lib/event-dates"
import { formatDate } from "@/lib/utils"
import type { getActivity, getCommunity, getLabs, getLog, getSeason, getWaiting } from "./dashboard-data"
import { PULSE_WEEKS } from "./dashboard-data"
import { DashboardFailed } from "./DashboardFailed"
import { EmptyState } from "./EmptyState"
import { AgeMatrix } from "./instruments/AgeMatrix"
import { AreaTrend } from "./instruments/AreaTrend"
import { Dial } from "./instruments/Dial"
import { LabScale } from "./instruments/LabScale"
import { ageCounts, pulseWeeks } from "./instruments/math"
import { PowerOn } from "./instruments/PowerOn"
import { PulseGrid } from "./instruments/PulseGrid"
import { Readout } from "./instruments/Readout"
import { Panel } from "./Panel"
import type { Settled } from "./settle"
import { StatusBadge } from "./StatusBadge"

type Of<F extends (...args: never[]) => unknown> = Settled<Awaited<ReturnType<F>>>

interface Props {
  now: Date
  /** True on the first visit of a browser session: the rings and trends draw in. */
  power: boolean
  /** Whether the role may open Impact Lab. */
  labCheckIn: boolean
  waiting: Of<typeof getWaiting>
  season: Of<typeof getSeason>
  community: Of<typeof getCommunity>
  labs: Of<typeof getLabs>
  activity: Of<typeof getActivity>
  log: Of<typeof getLog>
}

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

/** The control room, from figures already read and already permitted. */
export function DashboardView({ now, power, labCheckIn, waiting, season, community, labs, activity, log }: Props) {
  const next = season.ok ? season.value?.next : null
  const people = community.ok ? community.value : null
  const members = people?.members ?? null
  const counts = [
    { label: "Newsletter subscribers", value: people?.newsletter ?? null },
    { label: "Community posts", value: people?.posts ?? null, href: "/admin/community" },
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
                          {next._count.impactLabCohorts > 0 && labCheckIn && (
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
                  <>
                    {members && (
                      <div className="adm-grow">
                        <Readout label="Members" value={members[members.length - 1].total}>
                          <AreaTrend
                            label="Members by month"
                            unit="members"
                            empty="No members yet."
                            points={members.map((m) => ({ label: m.label, value: m.total, note: `${m.added} new` }))}
                          />
                        </Readout>
                      </div>
                    )}
                    {counts.length > 0 && (
                      <div className="adm-figs">
                        {counts.map((c) => (
                          <Readout key={c.label} label={c.label} value={c.value} href={c.href} />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </Panel>
            </div>
          )}

          {(!labs.ok || labs.value) && (
            <div className="adm-room-labs grid">
              <Panel title="Impact Labs">
                {!labs.ok ? (
                  <DashboardFailed what="The labs" />
                ) : (
                  <LabScale
                    href="/admin/impact-lab"
                    rows={(labs.value ?? []).map((lab) => ({ id: lab.cohort, label: lab.name, status: lab.status, registered: lab.registered, checkedIn: lab.checkedIn, projects: lab.projects }))}
                  />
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
