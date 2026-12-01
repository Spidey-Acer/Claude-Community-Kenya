import Link from "next/link"
import { redirect } from "next/navigation"
import { ChevronRight, Building2 } from "lucide-react"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import {
  PARTNER_CITIES,
  PARTNER_ORG_TYPE_LABELS,
  PARTNER_STATUSES,
  PARTNER_STATUS_LABELS,
  type PartnerStatus,
} from "@/lib/impact-lab/partner-application"

export const dynamic = "force-dynamic"

const STATUS_COLOURS: Record<PartnerStatus, string> = {
  NEW: "text-[#ffb000]",
  SHORTLISTED: "text-[#00d4ff]",
  LOCKED: "text-[#00ff41]",
  DECLINED: "text-[#ff3333]",
}

function parseStatus(value: string | string[] | undefined): PartnerStatus | undefined {
  const first = Array.isArray(value) ? value[0] : value
  return PARTNER_STATUSES.find((status) => status === first)
}

export default async function PartnersAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>
}) {
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined

  // The layout only gates on dashboard:view. This page holds organisations'
  // contact details, so it checks its own resource (admins only).
  if (!role || !hasPermission(role, "partners", "view")) {
    redirect("/admin")
  }

  const filter = parseStatus((await searchParams).status)

  const [applications, grouped, lockedByCity] = await Promise.all([
    prisma.impactLabPartnerApplication.findMany({
      where: filter ? { status: filter } : {},
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orgName: true,
        orgType: true,
        problemTitle: true,
        preferredCity: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.impactLabPartnerApplication.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.impactLabPartnerApplication.groupBy({
      by: ["preferredCity"],
      where: { status: "LOCKED" },
      _count: { _all: true },
    }),
  ])

  const counts = Object.fromEntries(PARTNER_STATUSES.map((status) => [status, 0])) as Record<PartnerStatus, number>
  for (const row of grouped) counts[row.status] = row._count._all
  const total = PARTNER_STATUSES.reduce((sum, status) => sum + counts[status], 0)

  // One partner per Lab: surface any city with more than one locked-in
  // organisation so a double lock is visible, not silently allowed.
  const doubleLocked = lockedByCity.filter((row) => row.preferredCity !== "Any" && row._count._all > 1)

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
      <AdminHeader title="Impact Lab Partners" />
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PARTNER_STATUSES.map((status) => (
            <div key={status} className="bg-[#0d0d0d] border border-[#1e1e1e] rounded p-3">
              <div className={`text-xl font-mono font-bold ${STATUS_COLOURS[status]}`}>{counts[status]}</div>
              <div className="text-[10px] font-mono text-[#555]">{PARTNER_STATUS_LABELS[status]}</div>
            </div>
          ))}
        </div>

        <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded p-3 text-[11px] font-mono text-[#888]">
          <span className="text-[#555]">Locked in by city: </span>
          {PARTNER_CITIES.map((city) => {
            const count = lockedByCity.find((row) => row.preferredCity === city)?._count._all ?? 0
            return (
              <span key={city} className="mr-4">
                {city} <span className={count > 0 ? "text-[#00ff41]" : "text-[#444]"}>{count}</span>
              </span>
            )
          })}
          {doubleLocked.length > 0 && (
            <p role="alert" className="mt-2 text-[#ffb000]">
              One partner per Lab: {doubleLocked.map((row) => row.preferredCity).join(", ")} has more than one
              organisation locked in.
            </p>
          )}
        </div>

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
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="border-b border-[#1e1e1e]">
                  {["Organisation", "Problem", "City", "Status", "Received"].map((heading) => (
                    <th
                      key={heading}
                      className="px-4 py-3 text-left text-[10px] font-mono font-semibold text-[#555] uppercase tracking-wider"
                    >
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
                      <Link href={`/admin/partners/${app.id}`} className="block hover:text-[#00ff41]">
                        <div className="text-sm font-mono text-[#e0e0e0]">{app.orgName}</div>
                        <div className="text-[11px] font-mono text-[#555]">{PARTNER_ORG_TYPE_LABELS[app.orgType]}</div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-mono text-[#aaa] max-w-[260px] truncate">{app.problemTitle}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-mono text-[#888]">{app.preferredCity}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-mono text-[#555]">{formatDate(app.createdAt.toISOString())}</span>
                    </td>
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
