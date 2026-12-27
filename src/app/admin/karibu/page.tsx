import { DataTable } from "@/components/admin/ui/DataTable"
import { AreaTrend } from "@/components/admin/ui/instruments/AreaTrend"
import { Matrix } from "@/components/admin/ui/instruments/AgeMatrix"
import { weeklySeries } from "@/components/admin/ui/instruments/math"
import { RingGauge } from "@/components/admin/ui/instruments/RingGauge"
import { StageFlow } from "@/components/admin/ui/instruments/StageFlow"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { requireAdminSession } from "@/lib/auth-helpers"
import { isKaribuEnabled, karibuCanaryPct } from "@/lib/karibu/feature-flag"
import { AUDIENCES, AUDIENCE_LABELS, INTENTS, INTENT_LABELS, type Audience, type Intent } from "@/lib/karibu/types"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { headline, stages, switchLine } from "./summary"

export const dynamic = "force-dynamic"

/** Column headings that fit a phone. */
const SHORT: Record<Audience, string> = { dev: "Dev", non_tech_pro: "Pro", student: "Stud", founder: "Fndr", creator: "Crea" }

const completed = { skipped: false, audience: { not: null }, completedAt: { not: null } }

function relativeTime(date: Date | null, now: Date): string {
  if (!date) return "Unknown"
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000)
  if (diff < 60) return "just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

/** /admin/karibu: how people get through the welcome questions, from the first session on. */
export default async function KaribuAdminPage() {
  await requireAdminSession()
  const now = new Date()

  const [started, skipped, pairs, days, joined, recent] = await Promise.all([
    prisma.onboardingSession.count(),
    prisma.onboardingSession.count({ where: { skipped: true } }),
    prisma.onboardingSession.groupBy({ by: ["audience", "intent"], where: completed, _count: { _all: true } }),
    // One row per Nairobi day that has a session, counted in the database.
    prisma.$queryRaw<{ day: string; started: number; finished: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM-DD') AS day, count(*)::int AS started, (count(*) FILTER (WHERE "completedAt" IS NOT NULL AND NOT skipped AND audience IS NOT NULL))::int AS finished FROM onboarding_sessions GROUP BY 1 ORDER BY 1`,
    prisma.joinApplication.count({ where: { karibuSessionId: { not: null } } }),
    prisma.onboardingSession.findMany({
      where: { skipped: false, audience: { not: null } },
      orderBy: { completedAt: "desc" },
      take: 10,
      select: { id: true, audience: true, intent: true, city: true, completedAt: true },
    }),
  ])
  const linked = await prisma.joinApplication.findMany({
    where: { karibuSessionId: { in: recent.map((s) => s.id) } },
    select: { karibuSessionId: true },
  })
  const lamp = switchLine(isKaribuEnabled(), karibuCanaryPct(), days)
  const applied = new Set(linked.map((a) => a.karibuSessionId))

  const finished = pairs.reduce((sum, p) => sum + p._count._all, 0)
  const weeks = weeklySeries(days, now)
  const week = (day: string) => `Week of ${formatDate(day)}`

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
          {lamp.on && <small>{headline(days, now)}</small>}
        </span>
      </p>

      <Panel title="From start to joining">
        <StageFlow label="Welcome questions, all time" stages={stages({ started, finished, skipped, joined })} />
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <Panel title="Finished">
          <RingGauge label="finished what they started" value={finished} max={started} />
        </Panel>
        <Panel title="Who finished, and what for">
          <Matrix
            label="Finished sessions by intent and audience"
            corner="Intent"
            columns={AUDIENCES.map((a) => ({ label: AUDIENCE_LABELS[a], short: SHORT[a] }))}
            rows={matrix}
            empty="No one has finished the questions yet."
          />
        </Panel>
      </div>

      <Panel title="Started each week">
        <AreaTrend
          label="Welcome questions started each week"
          unit="started"
          empty="No week has a session yet."
          points={weeks.map((w) => ({ label: week(w.week), axis: formatDate(w.week), value: w.started, note: `${w.finished} finished` }))}
        />
        {weeks.length > 0 && (
          <details className="adm-more">
            <summary>Show as a table</summary>
            <DataTable
              label="Sessions by week"
              emptyMessage="No week has a session yet."
              columns={[{ header: "Week", nowrap: true }, { header: "Started", numeric: true }, { header: "Finished", numeric: true }]}
              rows={[...weeks].reverse().map((w) => ({
                id: w.week,
                cells: [<strong key="w">{week(w.week)}</strong>, `${w.started} started`, `${w.finished} finished`],
              }))}
            />
          </details>
        )}
      </Panel>

      <Panel title="Recent completions" flush>
        <DataTable
          label="Recent completions"
          emptyMessage="No completions yet."
          columns={[{ header: "Audience" }, { header: "Intent" }, { header: "City" }, { header: "When", nowrap: true }, { header: "Application" }]}
          rows={recent.map((s) => ({
            id: s.id,
            cells: [
              s.audience ? AUDIENCE_LABELS[s.audience as Audience] : "Unknown",
              s.intent ? INTENT_LABELS[s.intent as Intent] : "No intent",
              s.city ?? "No city",
              relativeTime(s.completedAt, now),
              applied.has(s.id) ? "Applied to join" : "Not applied",
            ],
          }))}
        />
      </Panel>
    </div>
  )
}
