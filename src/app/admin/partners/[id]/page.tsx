/**
 * /admin/partners/[id]: one Impact Lab partner application in full, with the
 * status buttons, private notes and (super admin only) delete. Admins only.
 */
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Mail, Phone } from "lucide-react"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { PartnerReviewPanel } from "@/components/admin/PartnerReviewPanel"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { requireAdminSession } from "@/lib/auth-helpers"
import {
  PARTNER_AVAILABILITY_LABELS,
  PARTNER_SECTOR_LABELS,
  type PartnerAvailability,
  type PartnerSector,
} from "@/lib/impact-lab/partner-application"

export const dynamic = "force-dynamic"

const SECTION = "bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-5"
const SIDE = "bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-4"
const SECTION_TITLE = "text-[11px] font-mono font-semibold text-[#555] uppercase tracking-wider mb-3"
const BODY = "text-sm font-mono text-[#aaa] leading-relaxed whitespace-pre-wrap"

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-[#555]">{label}</span>
      <span className="text-[#888] text-right">{value}</span>
    </div>
  )
}

export default async function PartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "partners", "view")) {
    return (
      <div>
        <AdminHeader title="Lab Partner" />
        <p className="p-6 text-xs font-mono text-[#ff3333]">You do not have access to partner applications.</p>
      </div>
    )
  }

  const { id } = await params
  const app = await prisma.impactLabPartnerApplication.findUnique({ where: { id } })
  if (!app) notFound()

  return (
    <div>
      <AdminHeader title="Lab Partner" />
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
              <h2 className={SECTION_TITLE}>The problem, in their words</h2>
              <p className={BODY}>{app.problem}</p>
            </div>
            <div className={SECTION}>
              <h2 className={SECTION_TITLE}>Data they could share</h2>
              <p className={BODY}>{app.dataAvailable}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className={SIDE}>
              <h2 className={SECTION_TITLE}>Organisation</h2>
              <div className="space-y-2 text-[11px] font-mono">
                <div className="text-sm font-semibold text-[#e0e0e0]">{app.orgName}</div>
                <div className="text-[#888]">{PARTNER_SECTOR_LABELS[app.sector as PartnerSector] ?? app.sector}</div>
                <div className="pt-2 text-[#ccc]">
                  {app.contactName}, {app.role}
                </div>
                <a href={`mailto:${app.email}`} className="flex items-center gap-2 text-[#00d4ff] hover:underline break-all">
                  <Mail className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                  {app.email}
                </a>
                {app.phone && (
                  <div className="flex items-center gap-2 text-[#888]">
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    {app.phone}
                  </div>
                )}
              </div>
            </div>

            <div className={`${SIDE} space-y-1.5 text-[11px] font-mono`}>
              <Row
                label="Working calls"
                value={PARTNER_AVAILABILITY_LABELS[app.availability as PartnerAvailability] ?? app.availability}
              />
              <Row label="Received" value={formatDate(app.createdAt.toISOString())} />
              <Row label="Consent" value={`${formatDate(app.consentAt.toISOString())} (${app.consentVersion})`} />
              <Row
                label="Status changed"
                value={`${formatDate(app.statusChangedAt.toISOString())}${app.statusChangedBy ? ` by ${app.statusChangedBy}` : ""}`}
              />
            </div>

            <div className={SIDE}>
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
