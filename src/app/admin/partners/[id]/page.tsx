/**
 * /admin/partners/[id]: one Impact Lab partner application in full, with the
 * status buttons, private notes and (super admin only) delete. Admins only.
 */
import type { ReactNode } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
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
import { decodeForEdit, decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="adm-row-sub font-mono">{label}</dt>
      <dd className="adm-row-title">{children}</dd>
    </div>
  )
}

export default async function PartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "partners", "view")) {
    return (
      <div className="adm-content">
        <PageHeader title="Lab partner" />
        <EmptyState kind="failed" message="You do not have access to partner applications." />
      </div>
    )
  }

  const { id } = await params
  const row = await prisma.impactLabPartnerApplication.findUnique({ where: { id } })
  if (!row) notFound()
  const app = decodeStored(row)

  return (
    <div className="adm-content">
      <Link href="/admin/partners" className="adm-btn justify-self-start self-start" data-variant="ghost">
        <ArrowLeft size={16} aria-hidden="true" />
        All partners
      </Link>
      <PageHeader title={app.orgName} />
      <RecordLayout
        summary={
          <Panel title="Facts">
            <dl className="grid gap-3">
              <Row label="Status"><StatusBadge status={app.status} /></Row>
              <Row label="Sector">{PARTNER_SECTOR_LABELS[app.sector as PartnerSector] ?? app.sector}</Row>
              <Row label="Contact">{app.contactName}, {app.role}</Row>
              <Row label="Email"><a href={`mailto:${app.email}`} className="break-all">{app.email}</a></Row>
              {app.phone && <Row label="Phone">{app.phone}</Row>}
              <Row label="Working calls">{PARTNER_AVAILABILITY_LABELS[app.availability as PartnerAvailability] ?? app.availability}</Row>
              <Row label="Received">{formatDate(app.createdAt.toISOString())}</Row>
              <Row label="Consent">{formatDate(app.consentAt.toISOString())} ({app.consentVersion})</Row>
              <Row label="Status changed">
                {formatDate(app.statusChangedAt.toISOString())}{app.statusChangedBy ? ` by ${app.statusChangedBy}` : ""}
              </Row>
            </dl>
          </Panel>
        }
      >
        <div className="grid min-w-0 gap-4">
          <Panel title="The problem, in their words">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{app.problem}</p>
          </Panel>
          <Panel title="Data they could share">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{app.dataAvailable}</p>
          </Panel>
          <PartnerReviewPanel
            id={app.id}
            orgName={app.orgName}
            currentStatus={app.status}
            initialNotes={decodeForEdit(row.adminNotes ?? "")}
            canDelete={hasPermission(role, "partners", "delete")}
          />
        </div>
      </RecordLayout>
    </div>
  )
}
