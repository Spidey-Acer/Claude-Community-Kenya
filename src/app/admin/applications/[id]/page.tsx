import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { ReviewForm } from "@/components/admin/ReviewForm"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Mail, Github, ExternalLink } from "lucide-react"
import { AUDIENCE_LABELS, INTENT_LABELS, isAudience } from "@/lib/karibu/types"
import type { Intent } from "@/lib/karibu/types"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const app = await prisma.joinApplication.findUnique({ where: { id } })
  if (!app) notFound()

  const interests = Array.isArray(app.interests) ? (app.interests as string[]) : []

  return (
    <div>
      <AdminHeader title="Join Application" />
      <div className="p-6 max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/admin/applications" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to applications
          </Link>
          <StatusBadge status={app.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Experience</h2>
              <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.experience}</p>
            </div>

            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Why They Want to Join</h2>
              <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{app.reason}</p>
            </div>

            {interests.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Interests</h2>
                <div className="flex flex-wrap gap-1.5">
                  {interests.map((interest) => (
                    <span key={interest} className="text-[11px] font-body px-2 py-0.5 rounded bg-cyan/10 border border-cyan/20 text-cyan">
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Applicant</h2>
              <div className="space-y-2">
                <div className="text-sm font-body font-semibold text-text-primary">{app.name}</div>
                <a href={`mailto:${app.email}`} className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                  <Mail className="w-3 h-3" />
                  {app.email}
                </a>
                {app.github && (
                  <a href={app.github.startsWith("http") ? app.github : `https://github.com/${app.github}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                    <Github className="w-3 h-3" />
                    {app.github} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
                {app.heardFrom && (
                  <div className="text-[11px] font-body text-text-faint mt-2">
                    Heard from: <span className="text-text-dim">{app.heardFrom}</span>
                  </div>
                )}
              </div>
            </div>

            {app.karibuAudience && (
              <div className="bg-bg-secondary border border-green-primary/20 rounded-lg p-4">
                <h2 className="text-[11px] font-body font-semibold text-green-primary/70 uppercase tracking-wider mb-3">Karibu Context</h2>
                <div className="space-y-2">
                  <div>
                    <div className="text-[10px] font-body text-text-faint mb-1">Audience</div>
                    <span className="text-[11px] font-body px-2 py-0.5 rounded border border-green-primary/30 text-green-primary bg-green-primary/5">
                      {isAudience(app.karibuAudience) ? AUDIENCE_LABELS[app.karibuAudience] : app.karibuAudience}
                    </span>
                  </div>
                  {app.karibuIntent && (
                    <div>
                      <div className="text-[10px] font-body text-text-faint mb-1">Intent</div>
                      <span className="text-[11px] font-body px-2 py-0.5 rounded border border-cyan/30 text-cyan bg-cyan/5">
                        {INTENT_LABELS[app.karibuIntent as Intent] ?? app.karibuIntent}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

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
              </div>
            </div>

            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review</h2>
              <ReviewForm id={app.id} currentStatus={app.status} apiPath="/api/admin/applications" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
