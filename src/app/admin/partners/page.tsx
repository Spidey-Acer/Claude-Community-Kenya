/**
 * /admin/partners: Impact Lab partner applications, newest first, with a
 * filter by status. Admins only (the `partners` resource): the layout gates
 * on dashboard:view alone, and these rows hold organisations' contact details.
 */
import Link from "next/link"
import { Building2, ChevronRight } from "lucide-react"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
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
      <div>
        <AdminHeader title="Lab Partners" />
        <p className="p-6 text-xs font-mono text-[#ff3333]">You do not have access to partner applications.</p>
      </div>
    )
  }

  const filter = parseStatus((await searchParams).status)

  const [applications, grouped] = await Promise.all([
    prisma.impactLabPartnerApplication.findMany({
      where: filter ? { status: filter } : {},
      orderBy: { createdAt: "desc" },
      select: { id: true, orgName: true, sector: true, status: true, createdAt: true },
    }),
    prisma.impactLabPartnerApplication.groupBy({ by: ["status"], _count: { _all: true } }),
  ])

  const counts = Object.fromEntries(PARTNER_STATUSES.map((status) => [status, 0])) as Record<PartnerStatus, number>
  for (const row of grouped) counts[row.status] = row._count._all
  const total = PARTNER_STATUSES.reduce((sum, status) => sum + counts[status], 0)

  const tab = (status: PartnerStatus | undefined, label: string, count: number) => {
    const active = filter === status
    return (
      <Link
        key={label}
        href={status ? `/admin/partners?status=${status}` : "/admin/partners"}
        aria-current={active ? "page" : undefined}
        className={`rounded border px-3 py-2 text-[11px] font-mono transition-colors ${
          active ? "border-[#00ff41]/50 bg-[#00ff41]/10 text-[#00ff41]" : "border-[#1e1e1e] text-[#888] hover:text-[#ccc]"
        }`}
      >
        {label} <span className="text-[#555]">{count}</span>
      </Link>
    )
  }

  return (
    <div>
      <AdminHeader title="Lab Partners" />
      <div className="p-6 space-y-4">
        <p className="text-[11px] font-mono text-[#555]">
          Accepted means CCK chose the problem. Anthropic still approves the Lab. Declined applications are deleted after
          90 days, all others 12 months after their last status change.
        </p>

        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {tab(undefined, "All", total)}
          {PARTNER_STATUSES.map((status) => tab(status, PARTNER_STATUS_LABELS[status], counts[status]))}
        </nav>

        <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg overflow-x-auto">
          {applications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Building2 className="w-8 h-8 text-[#333] mb-3" aria-hidden="true" />
              <p className="text-sm font-mono text-[#555]">
                {filter ? `No ${PARTNER_STATUS_LABELS[filter].toLowerCase()} applications` : "No partner applications yet"}
              </p>
              <p className="text-xs font-mono text-[#333] mt-1">Submissions from /impact-lab/partner appear here</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-[#1e1e1e]">
                  {["Organisation", "Sector", "Status", "Received"].map((heading) => (
                    <th key={heading} className="px-4 py-3 text-left text-[10px] font-mono font-semibold text-[#555] uppercase tracking-wider">
                      {heading}
                    </th>
                  ))}
                  <th className="px-4 py-3 w-8">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#141414]">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-[#111] transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/admin/partners/${app.id}`} className="text-sm font-mono text-[#e0e0e0] hover:text-[#00ff41]">
                        {app.orgName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[11px] font-mono text-[#888]">{sectorLabel(app.sector)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3 text-[11px] font-mono text-[#555]">{formatDate(app.createdAt.toISOString())}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/partners/${app.id}`}
                        aria-label={`Open ${app.orgName}`}
                        className="inline-flex p-2 -m-2 text-[#444] hover:text-[#00ff41] transition-colors group-hover:text-[#00ff41]"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
