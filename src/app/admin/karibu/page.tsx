import { requireAdminSession } from "@/lib/auth-helpers"
import { isKaribuEnabled, karibuCanaryPct } from "@/lib/karibu/feature-flag"
import { prisma } from "@/lib/prisma"
import { KaribuView } from "./KaribuView"

export const dynamic = "force-dynamic"

const completed = { skipped: false, audience: { not: null }, completedAt: { not: null } }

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
  const applied = new Set(linked.map((a) => a.karibuSessionId))

  return (
    <KaribuView
      now={now}
      enabled={isKaribuEnabled()}
      pct={karibuCanaryPct()}
      started={started}
      skipped={skipped}
      joined={joined}
      pairs={pairs}
      days={days}
      recent={recent.map((s) => ({ ...s, applied: applied.has(s.id) }))}
    />
  )
}
