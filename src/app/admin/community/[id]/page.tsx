import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { CommunityActions } from "@/components/admin/CommunityActions"
import { CommentActions } from "@/components/admin/CommentActions"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Edit, ExternalLink, Tag } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const TYPE_LABELS: Record<string, string> = {
  MCP: "MCP",
  PROMPT: "Prompt",
  WORKFLOW: "Workflow",
  TOOL: "Tool",
}

export default async function CommunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const submission = await prisma.communitySubmission.findUnique({
    where: { id },
    include: {
      comments: { orderBy: { createdAt: "desc" } },
    },
  })
  if (!submission) notFound()

  const tags = (submission.tags as string[] | null) ?? []

  return (
    <div>
      <AdminHeader title="Submission Details" />
      <div className="p-6 max-w-4xl space-y-4">
        {/* Back + Status */}
        <div className="flex items-center justify-between">
          <Link href="/admin/community" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to community
          </Link>
          <StatusBadge status={submission.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Submission Info */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Submission Info</h2>
              <h1 className="text-base font-body font-bold text-text-primary mb-2">{decodeHtmlEntities(submission.title)}</h1>
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <span className="text-[11px] font-body px-2 py-0.5 rounded bg-bg-elevated border border-border-default text-text-dim">
                  {TYPE_LABELS[submission.type] ?? submission.type}
                </span>
                <span className="text-[11px] font-body text-text-faint">
                  by {submission.submitterName ? decodeHtmlEntities(submission.submitterName) : submission.submitterName}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Short Description</div>
                <p className="text-sm font-body text-text-secondary leading-relaxed">{decodeHtmlEntities(submission.shortDescription)}</p>
              </div>
              {submission.fullDescription && (
                <div className="space-y-1.5 mt-4">
                  <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Full Description</div>
                  <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{decodeHtmlEntities(submission.fullDescription)}</p>
                </div>
              )}
            </div>

            {/* Install Instructions */}
            {submission.installInstructions && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Install Instructions</h2>
                <pre className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap bg-bg-card border border-border-default rounded p-3">{decodeHtmlEntities(submission.installInstructions)}</pre>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Tags</h2>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, i) => (
                    <span key={i} className="flex items-center gap-1 text-[11px] font-body px-2.5 py-1 rounded bg-bg-elevated border border-border-default text-text-dim">
                      <Tag className="w-3 h-3" />
                      {decodeHtmlEntities(tag)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Review Notes */}
            {submission.reviewNotes && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Review Notes</h2>
                <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{submission.reviewNotes}</p>
              </div>
            )}

            {/* Comments */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">
                Comments ({submission.comments.length})
              </h2>
              {submission.comments.length === 0 ? (
                <p className="text-xs font-body text-text-faint">No comments yet</p>
              ) : (
                <div className="space-y-3">
                  {submission.comments.map((comment) => (
                    <div key={comment.id} className="bg-bg-card border border-border-default rounded-lg p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="text-[11px] font-body text-text-secondary font-semibold">{comment.authorName ? decodeHtmlEntities(comment.authorName) : comment.authorName}</span>
                          <span className="text-[10px] font-body text-text-faint ml-2">{formatDate(comment.createdAt.toISOString())}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={comment.status} />
                          <CommentActions
                            commentId={comment.id}
                            submissionId={submission.id}
                            currentStatus={comment.status}
                          />
                        </div>
                      </div>
                      <p className="text-xs font-body text-text-secondary leading-relaxed">{decodeHtmlEntities(comment.content)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Actions */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Actions</h2>
              <div className="space-y-2">
                <Link
                  href={`/admin/community/${submission.id}/edit`}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-cyan/10 hover:bg-cyan/20 border border-cyan/30 rounded text-[11px] font-body font-semibold text-cyan transition-all"
                >
                  <Edit className="w-3 h-3" />
                  Edit Submission
                </Link>
                <CommunityActions id={submission.id} title={decodeHtmlEntities(submission.title)} currentStatus={submission.status} />
              </div>
            </div>

            {/* Links */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Links</h2>
              <div className="space-y-2">
                {submission.url && (
                  <a href={submission.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    Project URL
                  </a>
                )}
                {submission.repoUrl && (
                  <a href={submission.repoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    Repository
                  </a>
                )}
              </div>
              {!submission.url && !submission.repoUrl && (
                <p className="text-[11px] font-body text-text-faint">No links provided</p>
              )}
            </div>

            {/* Submitter Info (admin only) */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Submitter</h2>
              <div className="space-y-1.5 text-[11px] font-body">
                <div className="flex justify-between">
                  <span className="text-text-faint">Name</span>
                  <span className="text-text-dim">{submission.submitterName ? decodeHtmlEntities(submission.submitterName) : submission.submitterName}</span>
                </div>
                {submission.submitterContact && (
                  <div className="flex justify-between">
                    <span className="text-text-faint">Contact</span>
                    <span className="text-text-dim">{decodeHtmlEntities(submission.submitterContact)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Metadata</h2>
              <div className="space-y-1.5 text-[11px] font-body">
                <div className="flex justify-between">
                  <span className="text-text-faint">Status</span>
                  <StatusBadge status={submission.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Type</span>
                  <span className="text-text-dim">{TYPE_LABELS[submission.type] ?? submission.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Upvotes</span>
                  <span className="text-text-dim">{submission.upvoteCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Created</span>
                  <span className="text-text-dim">{formatDate(submission.createdAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Updated</span>
                  <span className="text-text-dim">{formatDate(submission.updatedAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">ID</span>
                  <span className="text-text-faint text-[10px]">{submission.id.slice(0, 12)}...</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
