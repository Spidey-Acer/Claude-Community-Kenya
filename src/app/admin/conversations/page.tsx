import { prisma } from "@/lib/prisma"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { adminCan } from "@/components/admin/ui/admin-can"
import { settle } from "@/components/admin/ui/settle"
import { ConversationsBand } from "@/components/admin/ui/programme-bands"
import { contributionsByEvent, questionsWaiting } from "@/components/admin/ui/programme-data"
import { formatDate } from "@/lib/utils"
import { ConversationsTable } from "./ConversationsTable"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

const TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career Talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
  CONVERSATIONS: "Conversations",
}

/**
 * Admin list of every event, with Conversations-page attach state and Q&A
 * session count. Any event can take a Q&A session (the Impact Lab event
 * uses one without ever attaching a Conversations page); only Conversations-
 * type events are expected to attach a page, but the flow doesn't enforce it.
 */
export default async function ConversationsAdminPage() {
  await requireAdminSession()
  const can = await adminCan()
  const [events, contributions, waiting] = await Promise.all([
    prisma.event.findMany({
      orderBy: { date: "desc" },
      select: {
        id: true,
        title: true,
        date: true,
        type: true,
        conversationsPage: { select: { id: true, result: true } },
        _count: { select: { questionSessions: true } },
      },
    }),
    settle(contributionsByEvent(can)),
    settle(questionsWaiting(can)),
  ])

  const sorted = decodeStored(events).sort((a, b) => {
    if (a.type === "CONVERSATIONS" && b.type !== "CONVERSATIONS") return -1
    if (a.type !== "CONVERSATIONS" && b.type === "CONVERSATIONS") return 1
    return 0
  })

  return (
    <div className="adm-content">
      <PageHeader title="Conversations" description="Attach a page to run open participation, or open a question session for any event." />
      <ConversationsBand titles={new Map(sorted.map((e) => [e.id, e.title]))} contributions={contributions} waiting={waiting} />
      <ConversationsTable
        events={sorted.map((event) => ({
          id: event.id,
          title: event.title,
          date: formatDate(event.date.toISOString()),
          type: TYPE_LABELS[event.type] ?? event.type,
          page: event.conversationsPage ? (event.conversationsPage.result ? "Decided" : "Attached") : null,
          sessions: event._count.questionSessions,
        }))}
      />
    </div>
  )
}
