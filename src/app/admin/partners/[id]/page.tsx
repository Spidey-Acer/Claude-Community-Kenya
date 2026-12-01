import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft, Mail, Phone } from "lucide-react"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { PartnerReviewPanel } from "@/components/admin/PartnerReviewPanel"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { PARTNER_ORG_TYPE_LABELS } from "@/lib/impact-lab/partner-application"

export const dynamic = "force-dynamic"

const SECTION = "bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-5"
const SECTION_TITLE = "text-[11px] font-mono font-semibold text-[#555] uppercase tracking-wider mb-3"
const BODY = "text-sm font-mono text-[#aaa] leading-relaxed whitespace-pre-wrap"

export default async function PartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "partners", "view")) {
    redirect("/admin")
  }

  const { id } = await params
  const app = await prisma.impactLabPartnerApplication.findUnique({ where: { id } })
  if (!app) notFound()

  return (
    <div>
      <AdminHeader title="Impact Lab Partner" />
      <div className="p-6 max-w-5xl space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/admin/partners"
            className="flex items-center gap-1.5 text-xs font-mono text-[#555] hover:text-[#ccc] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to partners
          </Link>
          <StatusBadge status={app.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className={SECTION}>
              <h2 className={SECTION_TITLE}>Problem</h2>
              <p className="text-base font-mono font-bold text-[#e0e0e0] mb-3">{app.problemTitle}</p>
              <p className={BODY}>{app.problem}</p>
            </div>
            <div className={SECTION}>
              <h2 className={SECTION_TITLE}>Who is affected</h2>
              <p className={BODY}>{app.affected}</p>
            </div>
            <div className={SECTION}>
              <h2 className={SECTION_TITLE}>Data that exists</h2>
              <p className={BODY}>{app.dataAvailable}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-4">
              <h2 className={SECTION_TITLE}>Organisation</h2>
              <div className="space-y-2">
                <div className="text-sm font-mono font-semibold text-[#e0e0e0]">{app.orgName}</div>
                <div className="text-[11px] font-mono text-[#888]">{PARTNER_ORG_TYPE_LABELS[app.orgType]}</div>
                <div className="text-[11px] font-mono text-[#888]">Preferred city: {app.preferredCity}</div>
                <div className="pt-2 text-[11px] font-mono text-[#ccc]">{app.contactName}</div>
                <a
                  href={`mailto:${app.email}`}
                  className="flex items-center gap-2 text-[11px] font-mono text-[#00d4ff] hover:underline break-all"
                >
                  <Mail className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  {app.email}
                </a>
                {app.phone && (
                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#888]">
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    {app.phone}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-4 space-y-1.5 text-[11px] font-mono">
              <div className="flex justify-between">
                <span className="text-[#555]">Received</span>
                <span className="text-[#888]">{formatDate(app.createdAt.toISOString())}</span>
              </div>
              {app.reviewedAt && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#555]">Last status change</span>
                  <span className="text-[#888] text-right">
                    {formatDate(app.reviewedAt.toISOString())}
                    {app.reviewedBy ? ` by ${app.reviewedBy}` : ""}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-4">
              <h2 className={SECTION_TITLE}>Review</h2>
              <PartnerReviewPanel
                id={app.id}
                orgName={app.orgName}
                currentStatus={app.status}
                initialNotes={app.adminNotes ?? ""}
                canDelete={hasPermission(role, "partners", "delete")}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
