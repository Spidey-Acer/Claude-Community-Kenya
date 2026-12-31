/** The instrument bands of the People and System screens. A `null` figure set means no permission. */
import { Band, BandItem } from "./Band"
import { AgeMatrix } from "./instruments/AgeMatrix"
import { AreaTrend } from "./instruments/AreaTrend"
import { BarRows } from "./instruments/BarRows"
import { StageFlow } from "./instruments/StageFlow"
import type { accountsBand, Ages, inboxBand, reviewBand, teamBand } from "./people-bands"
import { ageSentence, flowStages, monthPoints, onlyOne, roleRows, weekPoints, type Point } from "./people-bands-math"
import type { Settled } from "./settle"

type Data<T extends (...args: never[]) => Promise<unknown>> = Awaited<ReturnType<T>>

const TOP_ROLES = 8

function ageItem(ages: Settled<Ages>) {
  return (
    <BandItem title="Age of the open ones" failed={ages.ok ? undefined : "The ages"} sparse={ages.ok ? ageSentence(ages.value) : null}>
      {ages.ok && <AgeMatrix label="Open ones by age" rows={[{ label: "Open", href: "", counts: ages.value }]} />}
    </BandItem>
  )
}

function trendItem(title: string, points: Settled<Point[]>, unit: string, what: string) {
  return (
    <BandItem title={title} failed={points.ok ? undefined : "The counts over time"} sparse={points.ok ? onlyOne(points.value, what) : null}>
      {points.ok && <AreaTrend label={title} unit={unit} points={points.value} />}
    </BandItem>
  )
}

const mapped = <A, B>(from: Settled<A>, to: (value: A) => B): Settled<B> => (from.ok ? { ok: true, value: to(from.value) } : from)

export function ReviewBandView({ data, now }: { data: Data<typeof reviewBand>; now: Date }) {
  if (!data) return null
  const flow = data.stages.ok ? flowStages(data.stages.value) : null
  const losses = flow?.stages.map((s) => s.gap).filter(Boolean).join(" · ")
  const only = flow?.total === 1 ? `1 received, ${flow.stages[1].value ? "decided" : "waiting"}.` : null
  return (
    <Band label="At a glance">
      {ageItem(data.ages)}
      {trendItem("Received by month", mapped(data.months, (rows) => monthPoints(rows, now)), "received", "received in the last 12 months")}
      <BandItem title="Decided" failed={flow ? undefined : "The decisions"} sparse={flow?.total === 0 ? "Nothing received yet." : only}>
        {flow && (
          <>
            <StageFlow label="Received, decided, approved" stages={flow.stages} />
            {/* The band has no room between stages, so what dropped out is said under them. */}
            {losses && <p className="adm-row-sub">{losses}</p>}
          </>
        )}
      </BandItem>
    </Band>
  )
}

export function InboxBandView({ data, now }: { data: Data<typeof inboxBand>; now: Date }) {
  if (!data) return null
  return (
    <Band label="At a glance">
      {ageItem(data.ages)}
      {trendItem("Received by week", mapped(data.weeks, (rows) => weekPoints(rows, now)), "received", "received in the last 26 weeks")}
    </Band>
  )
}

export function TeamBandView({ data }: { data: Data<typeof teamBand> }) {
  if (!data) return null
  const { roles } = data
  const total = roles.ok ? roles.value.reduce((n, r) => n + r.value, 0) : 0
  // One bar says nothing a list of the team does not.
  if (roles.ok && roles.value.length === 1 && total > 1) return null
  const sparse = !roles.ok || total > 1 ? null : total ? `1 member: ${roles.value[0].label}.` : "No members yet."
  return (
    <Band label="At a glance">
      <BandItem title={roles.ok && roles.value.length > TOP_ROLES ? "Most common roles" : "By role"} wide failed={roles.ok ? undefined : "The roles"} sparse={sparse}>
        {roles.ok && <BarRows label="Members by role" rows={roles.value} top={TOP_ROLES} />}
      </BandItem>
    </Band>
  )
}

export function AccountsBandView({ data, now }: { data: Data<typeof accountsBand>; now: Date }) {
  if (!data) return null
  const rows = mapped(data.roles, roleRows)
  const total = rows.ok ? rows.value.reduce((n, r) => n + r.value, 0) : 0
  const sparse = !rows.ok || total > 1 ? null : total ? `1 account: ${rows.value[0].label}.` : "No accounts yet."
  return (
    <Band label="Accounts at a glance">
      <BandItem title="Accounts by role" failed={rows.ok ? undefined : "The accounts"} sparse={sparse}>
        {rows.ok && <BarRows label="Accounts by role" rows={rows.value} />}
      </BandItem>
      {trendItem("New accounts by month", mapped(data.months, (m) => monthPoints(m, now)), "new accounts", "new in the last 12 months")}
    </Band>
  )
}
