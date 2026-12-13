import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { ReviewForm } from "@/components/admin/ReviewForm"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Mail, ExternalLink, Github } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function DemoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const demo = await prisma.demoRequest.findUnique({ where: { id } })
  if (!demo) notFound()

  const event = await prisma.event.findUnique({
    where: { id: demo.eventId },
    select: { title: true, slug: true },
  })

  return (
    <div>
      <AdminHeader title="Demo Request" />
      <div className="p-6 max-w-4xl space-y-4">
        {/* Back + Status */}
        <div className="flex items-center justify-between">
          <Link href="/admin/demos" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to demo requests
          </Link>
          <StatusBadge status={demo.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Demo Details */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Demo Details</h2>
              <h1 className="text-base font-body font-bold text-text-primary mb-2">{demo.projectTitle}</h1>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-[11px] font-body px-2 py-0.5 rounded bg-bg-elevated border border-border-default text-text-dim">
                  {demo.estimatedTime} min
                </span>
                {event && (
                  <Link
                    href={`/events/${event.slug}`}
                    className="text-[11px] font-body text-cyan hover:underline"
                  >
                    {event.title}
                  </Link>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Description</div>
                <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{demo.description}</p>
              </div>
            </div>

            {/* Links */}
            {(demo.demoUrl || demo.repoUrl) && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Links</h2>
                <div className="space-y-2">
                  {demo.demoUrl && (
                    <a href={demo.demoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                      <ExternalLink className="w-3 h-3" />
                      Live Demo
                    </a>
                  )}
                  {demo.repoUrl && (
                    <a href={demo.repoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                      <Github className="w-3 h-3" />
                      Repository
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Review Notes */}
            {demo.reviewNotes && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review Notes</h2>
                <p className="text-sm font-mono text-text-dim leading-relaxed whitespace-pre-wrap">{demo.reviewNotes}</p>
                {demo.reviewedAt && (
                  <p className="text-[10px] font-body text-text-faint mt-2">Reviewed on {formatDate(demo.reviewedAt.toISOString())}</p>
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
                <div className="text-sm font-body font-semibold text-text-primary">{demo.name}</div>
                <a href={`mailto:${demo.email}`} className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                  <Mail className="w-3 h-3" />
                  {demo.email}
                </a>
              </div>
            </div>

            {/* Meta */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Metadata</h2>
              <div className="space-y-1.5 text-[11px] font-body">
                <div className="flex justify-between">
                  <span className="text-text-faint">Submitted</span>
                  <span className="text-text-dim">{formatDate(demo.createdAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Status</span>
                  <StatusBadge status={demo.status} />
                </div>
                {demo.displayOrder !== null && (
                  <div className="flex justify-between">
                    <span className="text-text-faint">Display Order</span>
                    <span className="text-text-dim">{demo.displayOrder}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-text-faint">ID</span>
                  <span className="text-text-faint text-[10px]">{demo.id.slice(0, 12)}...</span>
                </div>
              </div>
            </div>

            {/* Review Actions */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review</h2>
              <ReviewForm id={demo.id} currentStatus={demo.status} apiPath="/api/admin/demos" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
