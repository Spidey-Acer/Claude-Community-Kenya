/**
 * /admin/partners: Impact Lab partner applications, newest first, with a
 * filter by status. Admins only (the `partners` resource): the layout gates
 * on dashboard:view alone, and these rows hold organisations' contact details.
 */
import Link from "next/link"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { age, heat } from "@/components/admin/ui/dashboard-format"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { settle } from "@/components/admin/ui/settle"
import { PartnersBand } from "@/components/admin/ui/programme-bands"
import { PartnersTable } from "./PartnersTable"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { requireAdminSession } from "@/lib/auth-helpers"
import {
  PARTNER_SECTOR_LABELS,
  PARTNER_STATUSES,
  PARTNER_STATUS_LABELS,
  type PartnerSector,
  type PartnerStatus,
} from "@/lib/impact-lab/partner-application"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

function parseStatus(value: string | string[] | undefined): PartnerStatus | undefined {
  const first = Array.isArray(value) ? value[0] : value
  return PARTNER_STATUSES.find((status) => status === first)
}

function sectorLabel(sector: string): string {
  return PARTNER_SECTOR_LABELS[sector as PartnerSector] ?? sector
}

export default async function PartnersAdminPage({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "partners", "view")) {
    return (
      <div className="adm-content">
        <PageHeader title="Lab partners" />
        <EmptyState kind="failed" message="You do not have access to partner applications." />
      </div>
    )
  }

  const filter = parseStatus((await searchParams).status)

  const [applications, grouped, open] = await Promise.all([
    prisma.impactLabPartnerApplication.findMany({
      where: filter ? { status: filter } : {},
      orderBy: { createdAt: "desc" },
      select: { id: true, orgName: true, sector: true, status: true, createdAt: true },
    }),
    prisma.impactLabPartnerApplication.groupBy({ by: ["status"], _count: { _all: true } }),
    // Dates only, for the ages in the band. This page has already checked `partners` view.
    settle(prisma.impactLabPartnerApplication.findMany({ where: { status: { in: ["NEW", "CONTACTED"] } }, select: { status: true, createdAt: true } })),
  ])

  const counts = Object.fromEntries(PARTNER_STATUSES.map((status) => [status, 0])) as Record<PartnerStatus, number>
  for (const row of grouped) counts[row.status] = row._count._all
  const total = PARTNER_STATUSES.reduce((sum, status) => sum + counts[status], 0)

  const now = new Date()
  const tab = (status: PartnerStatus | undefined, label: string, count: number) => (
    <Link
      key={label}
      href={status ? `/admin/partners?status=${status}` : "/admin/partners"}
      aria-current={filter === status ? "page" : undefined}
      className="adm-btn"
      data-variant={filter === status ? "primary" : "ghost"}
    >
      {label} {count}
    </Link>
  )

  return (
    <div className="adm-content">
      <PageHeader
        title="Lab partners"
        description="Accepted means CCK chose the problem. Anthropic still approves the Lab. Declined applications are deleted after 90 days, all others 12 months after their last status change."
      />
      <PartnersBand now={now} counts={counts} open={open} />
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {tab(undefined, "All", total)}
        {PARTNER_STATUSES.map((status) => tab(status, PARTNER_STATUS_LABELS[status], counts[status]))}
      </nav>
      <PartnersTable
        emptyMessage={filter ? `No ${PARTNER_STATUS_LABELS[filter].toLowerCase()} applications.` : "No partner applications yet."}
        partners={decodeStored(applications).map((app) => ({
          id: app.id,
          name: app.orgName,
          sector: sectorLabel(app.sector),
          status: app.status,
          date: formatDate(app.createdAt.toISOString()),
          waiting: app.status === "NEW" ? { age: age(app.createdAt, now), heat: heat(app.createdAt, now) } : null,
        }))}
      />
    </div>
  )
}
