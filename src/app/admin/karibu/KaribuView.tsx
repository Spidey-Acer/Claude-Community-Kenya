import { DataTable } from "@/components/admin/ui/DataTable"
import { Matrix } from "@/components/admin/ui/instruments/AgeMatrix"
import { AreaTrend } from "@/components/admin/ui/instruments/AreaTrend"
import { MONTH, monthlySeries, weeklySeries } from "@/components/admin/ui/instruments/math"
import { RingGauge } from "@/components/admin/ui/instruments/RingGauge"
import { StageFlow } from "@/components/admin/ui/instruments/StageFlow"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { AUDIENCES, AUDIENCE_LABELS, INTENTS, INTENT_LABELS, type Audience, type Intent } from "@/lib/karibu/types"
import { headline, stages, switchLine, trendRows } from "./summary"

/** Column headings: in full where there is room, short on a phone. */
const FULL: Record<Audience, string> = { dev: "Developer", non_tech_pro: "Professional", student: "Student", founder: "Founder", creator: "Creator" }
const SHORT: Record<Audience, string> = { dev: "Dev", non_tech_pro: "Pro", student: "Stud", founder: "Fndr", creator: "Crea" }

export interface KaribuData {
  now: Date
  enabled: boolean
  /** The share of visitors who get the questions when they are on. */
  pct: number
  started: number
  skipped: number
  joined: number
  /** Finished sessions, counted by audience and intent. */
  pairs: { audience: string | null; intent: string | null; _count: { _all: number } }[]
  /** One row per Nairobi day that has a session. */
  days: { day: string; started: number; finished: number }[]
  recent: { id: string; audience: string | null; intent: string | null; city: string | null; completedAt: Date | null; applied: boolean }[]
}

function relativeTime(date: Date | null, now: Date): string {
  if (!date) return "Unknown"
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diff < 60) return "just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export function KaribuView({ now, enabled, pct, started, skipped, joined, pairs, days, recent }: KaribuData) {
  const lamp = switchLine(enabled, pct, days)
  const finished = pairs.reduce((sum, p) => sum + p._count._all, 0)
  const trend = trendRows(weeklySeries(days, now), monthlySeries(days, now), MONTH)

  // Intents down the side, audiences across: every finished session is in one cell.
  const of = (intent: Intent | null) =>
    AUDIENCES.map((audience) => pairs.find((p) => p.audience === audience && p.intent === intent)?._count._all ?? 0)
  const matrix = finished
    ? [
        ...INTENTS.map((intent) => ({ label: INTENT_LABELS[intent], cells: of(intent) })),
        ...(of(null).some(Boolean) ? [{ label: "No intent given", cells: of(null) }] : []),
      ]
    : []

  return (
    <div className="adm-content">
      <PageHeader title="Karibu" description="How people get through the welcome questions." />
      <p className="adm-headline" data-on={lamp.on}>
        <span className="adm-lamp" aria-hidden="true" />
        <span>
          {lamp.text}
          {lamp.on && started > 0 && <small>{headline(days, now)}</small>}
        </span>
      </p>

      {started === 0 ? (
        <p className="adm-none">No session is recorded, so there is nothing to draw yet.</p>
      ) : (
        <>
          <Panel title="From start to joining">
            <StageFlow label="Welcome questions, all time" stages={stages({ started, finished, skipped, joined })} />
          </Panel>

          <div className="adm-pair">
            <Panel title="Finished">
              <RingGauge label="finished what they started" value={finished} max={started} />
            </Panel>
            <Panel title="Who finished, and what for">
              <Matrix
                label="Finished sessions by intent and audience"
                corner="Intent"
                columns={AUDIENCES.map((a) => ({ label: FULL[a], short: SHORT[a] }))}
                rows={matrix}
                empty="No one has finished the questions yet."
              />
            </Panel>
          </div>

          <Panel title={`Started each ${trend.by}`}>
            <AreaTrend
              label={`Welcome questions started each ${trend.by}`}
              unit="started"
              points={trend.rows.map((r) => ({ label: r.label, axis: r.axis, value: r.started, note: `${r.finished} finished` }))}
            />
            <details className="adm-more">
              <summary>Show as a table</summary>
              <DataTable
                label={`Sessions by ${trend.by}`}
                emptyMessage="No session yet."
                columns={[{ header: trend.by === "week" ? "Week" : "Month", nowrap: true }, { header: "Started", numeric: true }, { header: "Finished", numeric: true }]}
                rows={[...trend.rows].reverse().map((r) => ({
                  id: r.label,
                  cells: [<strong key="w">{r.label}</strong>, `${r.started} started`, `${r.finished} finished`],
                }))}
              />
            </details>
          </Panel>

          <Panel title="Recent completions" flush>
            <DataTable
              label="Recent completions"
              emptyMessage="No completions yet."
              columns={[{ header: "Audience" }, { header: "Intent" }, { header: "City" }, { header: "When", nowrap: true }, { header: "Application" }]}
              rows={recent.map((r) => ({
                id: r.id,
                cells: [
                  r.audience ? AUDIENCE_LABELS[r.audience as Audience] : "Unknown",
                  r.intent ? INTENT_LABELS[r.intent as Intent] : "No intent",
                  r.city ?? "No city",
                  relativeTime(r.completedAt, now),
                  r.applied ? "Applied to join" : "Not applied",
                ],
              }))}
            />
          </Panel>
        </>
      )}
    </div>
  )
}
