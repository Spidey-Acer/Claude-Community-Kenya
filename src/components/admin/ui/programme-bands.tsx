/** The bands of the Programme and Content list pages: pictures of figures already counted. */
import type { ReactNode } from "react"
import { BLOG_STATUS_OPTIONS } from "@/app/admin/blog/blog-fields"
import { COMMUNITY_STATUS_OPTIONS } from "@/app/admin/community/labels"
import { EVENT_TYPE_LABELS } from "@/app/admin/events/labels"
import { PARTNER_STATUSES, PARTNER_STATUS_LABELS, type PartnerStatus } from "@/lib/impact-lab/partner-application"
import { Band, BandItem } from "./Band"
import { sparse } from "./band-math"
import { AgeMatrix } from "./instruments/AgeMatrix"
import { AreaTrend } from "./instruments/AreaTrend"
import { BarRows } from "./instruments/BarRows"
import { Dial } from "./instruments/Dial"
import { ageCounts, type DialEvent } from "./instruments/math"
import { Readout } from "./instruments/Readout"
import { StageFlow } from "./instruments/StageFlow"
import type { Settled } from "./settle"

/** A count per id, city, kind or state. */
export type Count = { key: string; n: number }
type Month = { label: string; value: number }

const total = (rows: { n: number }[]) => rows.reduce((sum, r) => sum + r.n, 0)

/** One instrument: left out when the role may not see it, a sentence when it failed. */
function item<T>(data: Settled<T | null>, title: string, what: string, draw: (value: T) => { sparse?: string | null; body?: ReactNode }, wide?: boolean) {
  if (!data.ok) return <BandItem key={title} title={title} wide={wide} failed={what} />
  if (data.value === null) return null
  const { sparse: said, body } = draw(data.value)
  return (
    <BandItem key={title} title={title} wide={wide} sparse={said}>
      {body}
    </BandItem>
  )
}

/** Bars want one name each: a repeated title gets a number. */
function bars(rows: { name: string; n: number }[]) {
  const used = new Map<string, number>()
  return rows.map(({ name, n }) => {
    const nth = (used.get(name) ?? 0) + 1
    used.set(name, nth)
    return { label: nth > 1 ? `${name} (${nth})` : name, value: n }
  })
}

/** Every state in its own order, the ones with no row as 0. */
const states = (options: { value: string; label: string }[], rows: Count[]) =>
  options.map((o) => ({ label: o.label, value: rows.find((r) => r.key === o.value)?.n ?? 0 }))

function ranked(label: string, rows: Count[], name: (key: string) => string, one: string, many: string, top?: number) {
  return {
    sparse: sparse(total(rows), one, many),
    body: <BarRows label={label} rows={bars(rows.map((r) => ({ name: name(r.key), n: r.n })))} top={top} />,
  }
}

/** States side by side in their own order. They are not a funnel, so nothing is written between them. */
function flow(label: string, stages: { label: string; value: number; href?: string }[], one: string, many: string) {
  return {
    sparse: sparse(stages.reduce((sum, s) => sum + s.value, 0), one, many),
    body: <StageFlow label={label} stages={stages.map((s) => ({ ...s, gap: "" }))} />,
  }
}

function monthly(label: string, unit: string, points: Month[], one: string, many: string) {
  const count = points.reduce((sum, p) => sum + p.value, 0)
  return {
    sparse: count > 1 ? null : count === 1 ? `1 ${one} in the last twelve months.` : `No ${many} in the last twelve months.`,
    body: <AreaTrend label={label} unit={unit} points={points} />,
  }
}

export function EventsBand({ now, season, cities, kinds }: { now: Date; season: Settled<{ events: DialEvent[] } | null>; cities: Settled<Count[] | null>; kinds: Settled<Count[] | null> }) {
  return (
    <Band label="Events at a glance">
      {item(season, "Season", "The season", ({ events }) => ({ sparse: sparse(events.length, "event", "events"), body: <Dial events={events} now={now} size="small" /> }))}
      {item(cities, "By city, not called off", "The city counts", (rows) => ranked("Events by city", rows, (city) => city, "event", "events", 6))}
      {item(kinds, "By kind, not called off", "The kind counts", (rows) => ranked("Events by kind", rows, (kind) => EVENT_TYPE_LABELS[kind] ?? kind, "event", "events"))}
    </Band>
  )
}

export function ConversationsBand({ titles, contributions, waiting }: { titles: Map<string, string>; contributions: Settled<Count[] | null>; waiting: Settled<(Count & { title: string })[] | null> }) {
  return (
    <Band label="Conversations at a glance">
      {item(contributions, "Contributions per event", "The contributions", (rows) => ranked("Contributions per event", rows, (id) => titles.get(id) ?? "Unknown event", "contribution", "contributions", 8), true)}
      {item(waiting, "Questions waiting", "The waiting questions", (sessions) => {
        if (!sessions.length) return { sparse: "No questions are waiting." }
        // One event can have several sessions.
        const events = new Map<string, { name: string; n: number }>()
        for (const s of sessions) events.set(s.key, { name: s.title, n: (events.get(s.key)?.n ?? 0) + s.n })
        return {
          body: (
            <Readout label="Waiting" value={total(sessions)}>
              <BarRows label="Questions waiting per event" rows={bars([...events.values()])} top={4} series={3} />
            </Readout>
          ),
        }
      })}
    </Band>
  )
}

export function PartnersBand({ now, counts, open }: { now: Date; counts: Record<PartnerStatus, number>; open: Settled<{ status: string; createdAt: Date }[] | null> }) {
  const byState = PARTNER_STATUSES.map((s) => ({ label: PARTNER_STATUS_LABELS[s], value: counts[s], href: `/admin/partners?status=${s}` }))
  return (
    <Band label="Lab partners at a glance">
      {item<true>({ ok: true, value: true }, "By state", "The state counts", () => flow("Partner applications by state", byState, "application", "applications"), true)}
      {item(open, "Age of the open ones", "The ages", (rows) => ({
        sparse: sparse(rows.length, "open application", "open applications"),
        body: (
          <AgeMatrix
            label="Open partner applications by age"
            corner="State"
            rows={(["NEW", "CONTACTED"] as const).map((status) => ({
              label: PARTNER_STATUS_LABELS[status],
              href: `/admin/partners?status=${status}`,
              counts: ageCounts(rows.filter((r) => r.status === status).map((r) => r.createdAt), now),
            }))}
          />
        ),
      }))}
    </Band>
  )
}

export function PhotosBand({ titles, photos, hidden }: { titles: Map<string, string>; photos: Settled<Count[] | null>; hidden: Settled<{ hidden: number; of: number } | null> }) {
  return (
    <Band label="Photos at a glance">
      {item(photos, "Per event, top 8", "The photo counts", (rows) => ranked("Photos per event", rows, (id) => (id ? (titles.get(id) ?? "Unknown event") : "No event"), "photo", "photos", 8), true)}
      {/* With nothing hidden the header's link says all there is. */}
      {!(hidden.ok && hidden.value?.hidden === 0) && item(hidden, "Hidden site photos", "The hidden photos", (value) => ({
        body: <Readout label="Hidden" value={value.hidden} note={`of ${value.of} site photos`} href="/admin/photos/hidden" />,
      }))}
    </Band>
  )
}

export function BlogBand({ months, statuses }: { months: Settled<Month[] | null>; statuses: Settled<Count[] | null> }) {
  return (
    <Band label="Blog at a glance">
      {item(months, "Published by month", "The monthly figures", (points) => monthly("Posts published by month", "published", points, "post published", "posts published"), true)}
      {item(statuses, "By state", "The state counts", (rows) => flow("Posts by state", states(BLOG_STATUS_OPTIONS, rows), "post", "posts"))}
    </Band>
  )
}

export function GuidesBand({ state, months }: { state: Settled<{ published: number; drafts: number } | null>; months: Settled<Month[] | null> }) {
  return (
    <Band label="Guides at a glance">
      {item(state, "By state", "The state counts", (v) => flow("Guides by state", [{ label: "Draft", value: v.drafts }, { label: "Published", value: v.published }], "guide", "guides"))}
      {item(months, "Published by month", "The monthly figures", (points) => monthly("Guides published by month", "published", points, "guide published", "guides published"), true)}
    </Band>
  )
}

export function CommunityBand({ statuses, months, reactions }: { statuses: Settled<Count[] | null>; months: Settled<Month[] | null>; reactions: Settled<Count[] | null> }) {
  return (
    <Band label="Community hub at a glance">
      {item(statuses, "By state", "The state counts", (rows) => flow("Posts by state", states(COMMUNITY_STATUS_OPTIONS, rows), "post", "posts"))}
      {item(months, "Received by month", "The monthly figures", (points) => monthly("Posts received by month", "received", points, "post received", "posts received"))}
      {item(reactions, "Reactions", "The reactions", (rows) => ranked("Reactions by kind", rows, (emoji) => emoji, "reaction", "reactions", 5))}
    </Band>
  )
}
