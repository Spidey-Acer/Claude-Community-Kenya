import { notFound } from "next/navigation"
import Link from "next/link"
import { ExternalLink, Pencil } from "lucide-react"
import { CommentActions } from "@/components/admin/CommentActions"
import { CommunityActions } from "@/components/admin/CommunityActions"
import { Facts } from "@/components/admin/content/Facts"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { COMMUNITY_TYPE_LABELS } from "../labels"

export const dynamic = "force-dynamic"

const text = (value: string | null) => (value ? decodeHtmlEntities(value) : null)

export default async function CommunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const submission = await prisma.communitySubmission.findUnique({
    where: { id },
    include: { comments: { orderBy: { createdAt: "desc" } } },
  })
  if (!submission) notFound()

  const tags = (submission.tags as string[] | null) ?? []
  const title = decodeHtmlEntities(submission.title)
  const sections = [
    ["Short description", text(submission.shortDescription)],
    ["Full description", text(submission.fullDescription)],
    ["Install instructions", text(submission.installInstructions)],
    ["Review notes", submission.reviewNotes],
  ] as const
  const links = [
    ["Project", submission.url],
    ["Repository", submission.repoUrl],
  ] as const

  return (
    <div className="adm-content">
      <PageHeader
        title={title}
        action={
          <Link href={`/admin/community/${id}/edit`} className="adm-btn">
            <Pencil size={16} aria-hidden="true" />
            Edit
          </Link>
        }
      />
      <RecordLayout
        summary={
          <div className="grid gap-4">
            <Panel title="Facts">
              <Facts
                items={[
                  ["Status", <StatusBadge key="s" status={submission.status} />],
                  ["Type", COMMUNITY_TYPE_LABELS[submission.type] ?? submission.type],
                  ["From", text(submission.submitterName)],
                  ["Contact", text(submission.submitterContact)],
                  ["Tags", tags.map((t) => decodeHtmlEntities(t)).join(", ")],
                  ["Votes", submission.upvoteCount],
                  ["Sent", formatDate(submission.createdAt.toISOString())],
                ]}
              />
            </Panel>
            {links.some(([, href]) => href) && (
              <Panel title="Links">
                <ul className="grid">
                  {links.map(([label, href]) =>
                    href && /^https?:\/\//i.test(href) ? (
                      <li key={label}>
                        <a className="adm-link" href={href} target="_blank" rel="noopener noreferrer">
                          <ExternalLink size={14} aria-hidden="true" />
                          {label}
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </Panel>
            )}
          </div>
        }
      >
        <div className="grid gap-4">
          {/* The decision first, so it is in reach without scrolling past the text. */}
          <Panel title="Decision">
            <CommunityActions id={submission.id} title={title} currentStatus={submission.status} />
          </Panel>
          {sections.map(([label, value]) =>
            value ? (
              <Panel key={label} title={label}>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{value}</p>
              </Panel>
            ) : null,
          )}
          <Panel title={`Comments (${submission.comments.length})`}>
            {submission.comments.length === 0 ? (
              <EmptyState message="No comments yet." />
            ) : (
              <ul className="grid gap-4">
                {submission.comments.map((comment) => (
                  <li key={comment.id} className="grid gap-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{text(comment.authorName)}</strong> <span data-tone="done">{formatDate(comment.createdAt.toISOString())}</span>
                      </span>
                      <StatusBadge status={comment.status} />
                    </div>
                    <p className="break-words">{decodeHtmlEntities(comment.content)}</p>
                    <CommentActions commentId={comment.id} submissionId={submission.id} currentStatus={comment.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </RecordLayout>
    </div>
  )
}
