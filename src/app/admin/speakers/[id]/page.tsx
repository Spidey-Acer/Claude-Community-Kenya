import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { ReviewForm } from "@/components/admin/ReviewForm"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Mail, Phone, Linkedin, Github, Globe, ExternalLink } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const CATEGORY_LABELS: Record<string, string> = {
  FINTECH: "Fintech",
  TECHNICAL: "Technical",
  CAREER: "Career / Community",
  LIVE_DEMO: "Live Demo",
  OTHER: "Other",
}

export default async function SpeakerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const app = await prisma.speakerApplication.findUnique({ where: { id } })
  if (!app) notFound()

  return (
    <div>
      <AdminHeader title="Speaker Application" />
      <div className="p-6 max-w-4xl space-y-4">
        {/* Back + Status */}
        <div className="flex items-center justify-between">
          <Link href="/admin/speakers" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to applications
          </Link>
          <StatusBadge status={app.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Talk Details */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Talk Details</h2>
              <h1 className="text-base font-body font-bold text-text-primary mb-2">{app.topic}</h1>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-[11px] font-body px-2 py-0.5 rounded bg-bg-elevated border border-border-default text-text-dim">
                  {CATEGORY_LABELS[app.category] ?? app.category}
                </span>
                {app.preferredEvent && (
                  <span className="text-[11px] font-body text-text-faint">Preferred: {app.preferredEvent}</span>
                )}
                {app.preferredCity && (
                  <span className="text-[11px] font-body text-text-faint">City: {app.preferredCity}</span>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Abstract</div>
                <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.abstract}</p>
              </div>
            </div>

            {/* Bio */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Speaker Bio</h2>
              <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.bio}</p>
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
                  {app.portfolio && (
                    <a href={app.portfolio} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Globe className="w-3 h-3" />
                      Portfolio <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                  {app.website && (
                    <a href={app.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                      <Globe className="w-3 h-3" />
                      Website <ExternalLink className="w-2.5 h-2.5" />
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
              <ReviewForm id={app.id} currentStatus={app.status} apiPath="/api/admin/speakers" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
