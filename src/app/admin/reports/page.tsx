import { prisma } from "@/lib/prisma"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { age, heat } from "@/components/admin/ui/dashboard-format"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { auth } from "@/auth"
import { canFor, inboxBand } from "@/components/admin/ui/people-bands"
import { InboxBandView } from "@/components/admin/ui/PeopleBands"
import { ReportsTable } from "./ReportsTable"
import { formatDate } from "@/lib/utils"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const TARGET_LABELS: Record<string, string> = {
  SUBMISSION: "Submission",
  COMMENT: "Comment",
  UPDATE: "Update",
}

const REASON_LABELS: Record<string, string> = {
  SPAM: "Spam",
  ABUSE: "Abuse",
  OFF_TOPIC: "Off-topic",
  PLAGIARISM: "Plagiarism",
  OTHER: "Other",
}

/**
 * Admin queue of OPEN content reports.
 *
 * Resolves each report's target to a link into the existing community admin
 * pages rather than the public site — a moderator acting on a report needs
 * the moderation controls (approve/reject/delete), not the public read view.
 * SUBMISSION reports link straight to the submission; COMMENT reports are
 * resolved to their parent submission (comments have no page of their own).
 * UPDATE reports are unlinked — ShowcaseUpdate is a Phase 2 model that
 * doesn't exist yet, so no UPDATE report can be filed in Phase 1.
 */
export default async function ReportsAdminPage() {
  await requireAdminSession()
  const bandRead = inboxBand("reports", canFor(await auth()), new Date())
  const reports = await prisma.contentReport.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "desc" },
    include: { reporter: { select: { firstName: true, lastName: true } } },
  })

  const submissionIds = reports.filter(r => r.targetType === "SUBMISSION").map(r => r.targetId)
  const commentIds = reports.filter(r => r.targetType === "COMMENT").map(r => r.targetId)

  const [submissions, comments] = await Promise.all([
    submissionIds.length
      ? prisma.communitySubmission.findMany({
          where: { id: { in: submissionIds } },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    commentIds.length
      ? prisma.communityComment.findMany({
          where: { id: { in: commentIds } },
          select: { id: true, submissionId: true, content: true },
        })
      : Promise.resolve([]),
  ])

  const submissionById = new Map(submissions.map(s => [s.id, s]))
  const commentById = new Map(comments.map(c => [c.id, c]))

  function targetLink(report: (typeof reports)[number]): { label: string; href: string | null } {
    if (report.targetType === "SUBMISSION") {
      const submission = submissionById.get(report.targetId)
      return submission
        ? { label: decodeHtmlEntities(submission.title), href: `/admin/community/${submission.id}` }
        : { label: "Submission (deleted)", href: null }
    }
    if (report.targetType === "COMMENT") {
      const comment = commentById.get(report.targetId)
      return comment
        ? { label: decodeHtmlEntities(comment.content).slice(0, 60), href: `/admin/community/${comment.submissionId}` }
        : { label: "Comment (deleted)", href: null }
    }
    return { label: "Showcase update", href: null }
  }

  const now = new Date()
  const band = await bandRead
  return (
    <div className="adm-content">
      <PageHeader title="Reports" description="Content members have flagged." />
      <InboxBandView data={band} now={now} />
      <ReportsTable
        reports={reports.map((report) => {
          const target = targetLink(report)
          return {
            id: report.id,
            kind: TARGET_LABELS[report.targetType] ?? report.targetType,
            label: target.label,
            href: target.href,
            reason: REASON_LABELS[report.reason] ?? report.reason,
            detail: report.detail ? decodeHtmlEntities(report.detail) : "\u2014",
            reporter: report.reporter
              ? decodeHtmlEntities(`${report.reporter.firstName} ${report.reporter.lastName}`)
              : "Anonymous",
            date: formatDate(report.createdAt.toISOString()),
            age: age(report.createdAt, now),
            heat: heat(report.createdAt, now),
          }
        })}
      />
    </div>
  )
}
