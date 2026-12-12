import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ChevronRight, Lightbulb } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const STAGE_LABELS: Record<string, string> = {
  IDEA: "Idea",
  MVP: "MVP",
  GROWING: "Growing",
}

export default async function IdeasPage() {
  await requireAdminSession()
  const submissions = await prisma.ideaSubmission.findMany({
    orderBy: { createdAt: "desc" },
  })

  const counts = {
    total: submissions.length,
    pending: submissions.filter((s) => s.status === "PENDING").length,
    approved: submissions.filter((s) => s.status === "APPROVED").length,
    rejected: submissions.filter((s) => s.status === "REJECTED").length,
  }

  return (
    <div>
      <AdminHeader title="Idea Submissions" />
      <div className="p-6 space-y-4">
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

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {submissions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Lightbulb className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No idea submissions yet</p>
              <p className="text-xs font-body text-text-faint mt-1">Submissions via /submit-idea will appear here</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Project</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Stage</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Contact</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-bg-card transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/admin/ideas/${sub.id}`} className="block hover:text-green-primary">
                        <div className="text-sm font-body text-text-primary">{sub.title}</div>
                        <div className="text-[11px] font-body text-text-faint max-w-[220px] truncate">{sub.description}</div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{STAGE_LABELS[sub.stage] ?? sub.stage}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[11px] font-body text-text-dim">{sub.contactName}</div>
                      <div className="text-[10px] font-body text-text-faint">{sub.contactEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-faint">{formatDate(sub.createdAt.toISOString())}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/ideas/${sub.id}`} aria-label="View details" className="inline-flex p-2 -m-2 text-text-faint hover:text-green-primary transition-colors group-hover:text-green-primary">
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
