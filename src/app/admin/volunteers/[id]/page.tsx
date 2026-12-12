import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { ReviewForm } from "@/components/admin/ReviewForm"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Mail, Phone, Linkedin, Github, Globe, ExternalLink, Twitter } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const ROLE_LABELS: Record<string, string> = {
  SOCIAL_MEDIA_MANAGER: "Social Media Manager",
  COMMUNITY_MANAGER: "Community Manager",
  CONTENT_CREATOR: "Content Creator",
  EVENT_COORDINATOR: "Event Coordinator",
}

const ROLE_COLORS: Record<string, string> = {
  SOCIAL_MEDIA_MANAGER: "#5865F2",
  COMMUNITY_MANAGER: "#25D366",
  CONTENT_CREATOR: "#ffb000",
  EVENT_COORDINATOR: "#00d4ff",
}

export default async function VolunteerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const app = await prisma.volunteerApplication.findUnique({ where: { id } })
  if (!app) notFound()

  const roleColor = ROLE_COLORS[app.role] ?? "#888"

  return (
    <div>
      <AdminHeader title="Volunteer Application" />
      <div className="p-6 max-w-4xl space-y-4">
        {/* Back + Status */}
        <div className="flex items-center justify-between">
          <Link href="/admin/volunteers" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to volunteers
          </Link>
          <StatusBadge status={app.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Role & Availability */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Volunteer Details</h2>
              <div className="flex items-center gap-3 mb-4">
                <span
                  className="text-sm font-body font-bold px-3 py-1 rounded"
                  style={{
                    color: roleColor,
                    backgroundColor: `${roleColor}15`,
                    border: `1px solid ${roleColor}30`,
                  }}
                >
                  {ROLE_LABELS[app.role] ?? app.role}
                </span>
                <span className="text-[11px] font-body text-text-faint">
                  Availability: {app.availability}
                </span>
              </div>
            </div>

            {/* Experience */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Experience</h2>
              <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.experience}</p>
            </div>

            {/* Motivation */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Motivation</h2>
              <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.motivation}</p>
            </div>

            {/* Review Notes (if any) */}
            {app.reviewNotes && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review Notes</h2>
                <p className="text-sm font-mono text-text-dim leading-relaxed whitespace-pre-wrap">{app.reviewNotes}</p>
                {app.reviewedAt && (
                  <p className="text-[10px] font-body text-text-faint mt-2">Reviewed on {formatDate(app.reviewedAt.toISOString())}</p>
                )}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Contact */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Applicant</h2>
              <div className="space-y-2">
                <div className="text-sm font-body font-semibold text-text-primary">{app.name}</div>
                <a href={`mailto:${app.email}`} className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                  <Mail className="w-3 h-3" />
                  {app.email}
                </a>
                {app.phone && (
                  <div className="flex items-center gap-2 text-[11px] font-body text-text-dim">
                    <Phone className="w-3 h-3" />
                    {app.phone}
                  </div>
                )}
                <div className="pt-1 space-y-1.5">
                  {app.linkedIn && (
                    <a href={app.linkedIn} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Linkedin className="w-3 h-3" />
                      LinkedIn <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                  {app.github && (
                    <a href={app.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Github className="w-3 h-3" />
                      GitHub <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                  {app.twitter && (
                    <a href={app.twitter} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Twitter className="w-3 h-3" />
                      Twitter <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                  {app.portfolio && (
                    <a href={app.portfolio} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Globe className="w-3 h-3" />
                      Portfolio <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Meta */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Metadata</h2>
              <div className="space-y-1.5 text-[11px] font-body">
                <div className="flex justify-between">
                  <span className="text-text-faint">Submitted</span>
                  <span className="text-text-dim">{formatDate(app.createdAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Status</span>
                  <StatusBadge status={app.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">ID</span>
                  <span className="text-text-faint text-[10px]">{app.id.slice(0, 12)}...</span>
                </div>
              </div>
            </div>

            {/* Review Actions */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review</h2>
              <ReviewForm id={app.id} currentStatus={app.status} apiPath="/api/admin/volunteers" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
