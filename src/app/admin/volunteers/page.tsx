import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ChevronRight, HandHeart } from "lucide-react"
import {
  VOLUNTEER_ROLE_LABELS as ROLE_LABELS,
  VOLUNTEER_ROLE_COLORS as ROLE_COLORS,
} from "@/lib/volunteer-roles"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function VolunteersPage() {
  await requireAdminSession()
  const applications = await prisma.volunteerApplication.findMany({
    orderBy: { createdAt: "desc" },
  })

  const counts = {
    total: applications.length,
    pending: applications.filter((a) => a.status === "PENDING").length,
    approved: applications.filter((a) => a.status === "APPROVED").length,
    rejected: applications.filter((a) => a.status === "REJECTED").length,
  }

  return (
    <div>
      <AdminHeader title="Volunteer Applications" />
      <div className="p-6 space-y-4">
        {/* Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total", value: counts.total, color: "var(--text-dim)" },
            { label: "Pending", value: counts.pending, color: "var(--amber)" },
            { label: "Approved", value: counts.approved, color: "var(--green-primary)" },
            { label: "Rejected", value: counts.rejected, color: "var(--red)" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-bg-secondary border border-border-default rounded p-3">
              <div className="text-xl font-body font-bold" style={{ color }}>{value}</div>
              <div className="text-[10px] font-body text-text-faint">{label}</div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {applications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <HandHeart className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No volunteer applications yet</p>
              <p className="text-xs font-body text-text-faint mt-1">Applications submitted via /volunteer will appear here</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Applicant</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Availability</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-bg-card transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/admin/volunteers/${app.id}`} className="block hover:text-green-primary">
                        <div className="text-sm font-body text-text-primary">{app.name}</div>
                        <div className="text-[11px] font-body text-text-faint">{app.email}</div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="text-[11px] font-body font-semibold px-2 py-0.5 rounded"
                        style={{
                          color: ROLE_COLORS[app.role] ?? "#888",
                          backgroundColor: `${ROLE_COLORS[app.role] ?? "#888"}15`,
                          border: `1px solid ${ROLE_COLORS[app.role] ?? "#888"}30`,
                        }}
                      >
                        {ROLE_LABELS[app.role] ?? app.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{app.availability}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-faint">{formatDate(app.createdAt.toISOString())}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/volunteers/${app.id}`} aria-label="View details" className="inline-flex p-2 -m-2 text-text-faint hover:text-green-primary transition-colors group-hover:text-green-primary">
                        <ChevronRight className="w-4 h-4" />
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
