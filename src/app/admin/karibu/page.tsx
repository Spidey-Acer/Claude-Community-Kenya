import { prisma } from "@/lib/prisma"
import { DataTable } from "@/components/admin/ui/DataTable"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { StatTile } from "@/components/admin/ui/StatTile"
import {
  AUDIENCES,
  INTENTS,
  AUDIENCE_LABELS,
  INTENT_LABELS,
  type Audience,
  type Intent,
} from "@/lib/karibu/types"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

/**
 * /admin/karibu — Onboarding funnel analytics dashboard.
 * Shows session stats, audience + intent breakdowns, 7-day trend, and
 * recent completions with JoinApplication linkage.
 */
export default async function KaribuAdminPage() {
  await requireAdminSession()
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const sevenDaysAgo = new Date(startOfToday)
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6) // inclusive of today = 7 days

  // ── Single batch fetch for 7-day window (buckets computed below) ──────────
  const [
    allSessions,
    todayStarted,
    todayCompleted,
    totalCompleted,
    totalSessions,
    activePersonalised,
    recentCompletions,
  ] = await Promise.all([
    // Full 7-day window for trend; select minimal fields
    prisma.onboardingSession.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true, completedAt: true, skipped: true, audience: true },
    }),
    // Today counts
    prisma.onboardingSession.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.onboardingSession.count({
      where: {
        completedAt: { gte: startOfToday },
        skipped: false,
        audience: { not: null },
      },
    }),
    // All-time counts for rate + breakdowns
    prisma.onboardingSession.count({
      where: { completedAt: { not: null }, skipped: false, audience: { not: null } },
    }),
    prisma.onboardingSession.count(),
    prisma.onboardingSession.count({ where: { audience: { not: null }, skipped: false } }),
    // Recent 10 completions
    prisma.onboardingSession.findMany({
      where: { skipped: false, audience: { not: null } },
      orderBy: { completedAt: "desc" },
      take: 10,
      select: {
        id: true,
        audience: true,
        intent: true,
        city: true,
        completedAt: true,
        createdAt: true,
      },
    }),
  ])

  // Completion rate
  const completionRate =
    totalSessions === 0 ? 0 : Math.round((totalCompleted / totalSessions) * 100)

  // ── Audience breakdown ────────────────────────────────────────────────────
  const audienceCounts: Record<Audience, number> = {
    dev: 0,
    non_tech_pro: 0,
    student: 0,
    founder: 0,
    creator: 0,
  }
  // Re-use allSessions for audience counts (only 7-day; do a separate full-period count)
  // For audience breakdown we need all-time, so query separately
  const audienceRows = await prisma.onboardingSession.groupBy({
    by: ["audience"],
    where: { skipped: false, audience: { not: null }, completedAt: { not: null } },
    _count: { audience: true },
  })
  for (const row of audienceRows) {
    if (row.audience) audienceCounts[row.audience as Audience] = row._count.audience
  }

  // ── Intent breakdown ──────────────────────────────────────────────────────
  const intentCounts: Record<Intent, number> = {
    learn_basics: 0,
    find_event: 0,
    find_collaborators: 0,
    build: 0,
    hire_or_partner: 0,
    other: 0,
  }
  const intentRows = await prisma.onboardingSession.groupBy({
    by: ["intent"],
    where: { skipped: false, intent: { not: null }, completedAt: { not: null } },
    _count: { intent: true },
  })
  for (const row of intentRows) {
    if (row.intent) intentCounts[row.intent as Intent] = row._count.intent
  }

  // ── 7-day trend: bucket from in-memory `allSessions` ─────────────────────
  type DayBucket = { label: string; started: number; completed: number; skipped: number }
  const trendDays: DayBucket[] = []
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(startOfToday)
    dayStart.setDate(dayStart.getDate() - i)
    const dayEnd = new Date(dayStart)
    dayEnd.setDate(dayEnd.getDate() + 1)

    const label = dayStart.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
    let started = 0, completed = 0, skipped = 0
    for (const s of allSessions) {
      if (s.createdAt >= dayStart && s.createdAt < dayEnd) {
        started++
        if (s.skipped) skipped++
        else if (s.completedAt) completed++
      }
    }
    trendDays.push({ label, started, completed, skipped })
  }
  // Reverse so newest first
  trendDays.reverse()

  // ── Linked check for recent completions ──────────────────────────────────
  const completionIds = recentCompletions.map((s) => s.id)
  const linkedApps = await prisma.joinApplication.findMany({
    where: { karibuSessionId: { in: completionIds } },
    select: { karibuSessionId: true },
  })
  const linkedSet = new Set(linkedApps.map((a) => a.karibuSessionId))

  // ── Relative time helper ──────────────────────────────────────────────────
  function relativeTime(date: Date | null): string {
    if (!date) return "Unknown"
    // eslint-disable-next-line react-hooks/purity -- server component; "now" is request time
    const diff = Math.floor((Date.now() - date.getTime()) / 1000)
    if (diff < 60) return "just now"
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  }

  const share = (count: number) => (totalCompleted === 0 ? 0 : Math.round((count / totalCompleted) * 100))
  const breakdowns = [
    ["Audiences, all completions", AUDIENCES.map((a) => ({ label: AUDIENCE_LABELS[a], count: audienceCounts[a] }))],
    ["Intents, all completions", INTENTS.map((i) => ({ label: INTENT_LABELS[i], count: intentCounts[i] }))],
  ] as const

  return (
    <div className="adm-content">
      <PageHeader title="Karibu" description="How people get through the welcome questions." />
      <div className="adm-stats">
        <StatTile label="Started today" value={todayStarted} />
        <StatTile label="Completed today" value={todayCompleted} />
        <StatTile label="Completion rate (%)" value={completionRate} />
        <StatTile label="Personalised visitors" value={activePersonalised} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {breakdowns.map(([title, rows]) => (
          <Panel key={title} title={title}>
            <ul className="grid gap-3">
              {rows.map((row) => (
                <li key={row.label} className="grid gap-1 text-sm">
                  <span className="flex justify-between gap-2">
                    <span>{row.label}</span>
                    <span className="font-mono tabular-nums">{row.count} · {share(row.count)}%</span>
                  </span>
                  <span className="block h-1 rounded" style={{ background: "var(--adm-l3)" }} aria-hidden="true">
                    <span className="block h-full rounded" style={{ width: `${share(row.count)}%`, background: "var(--adm-go-fill)" }} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>

      <Panel title="Last 7 days" flush>
        <DataTable
          label="Last 7 days"
          emptyMessage="Nothing in the last 7 days."
          columns={[{ header: "Day", nowrap: true }, { header: "Started", numeric: true }, { header: "Completed", numeric: true }, { header: "Skipped", numeric: true }]}
          rows={trendDays.map((day) => ({
            id: day.label,
            cells: [<strong key="d">{day.label}</strong>, `${day.started} started`, `${day.completed} done`, `${day.skipped} skipped`],
          }))}
        />
      </Panel>

      <Panel title="Recent completions" flush>
        <DataTable
          label="Recent completions"
          emptyMessage="No completions yet."
          columns={[{ header: "Audience" }, { header: "Intent" }, { header: "City" }, { header: "When", nowrap: true }, { header: "Application" }]}
          rows={recentCompletions.map((s) => ({
            id: s.id,
            cells: [
              s.audience ? AUDIENCE_LABELS[s.audience as Audience] : "Unknown",
              s.intent ? INTENT_LABELS[s.intent as Intent] : "No intent",
              s.city ?? "No city",
              relativeTime(s.completedAt),
              linkedSet.has(s.id) ? "Applied to join" : "Not applied",
            ],
          }))}
        />
      </Panel>
    </div>
  )
}
