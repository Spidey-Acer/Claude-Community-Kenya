import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { AttachPageButton } from "@/components/admin/conversations/AttachPageButton"
import { formatDate } from "@/lib/utils"
import Link from "next/link"
import { MessageSquare, Calendar, ArrowRight } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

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
  const events = await prisma.event.findMany({
    orderBy: { date: "desc" },
    select: {
      id: true,
      title: true,
      date: true,
      type: true,
      conversationsPage: { select: { id: true, result: true } },
      _count: { select: { questionSessions: true } },
    },
  })

  const sorted = [...events].sort((a, b) => {
    if (a.type === "CONVERSATIONS" && b.type !== "CONVERSATIONS") return -1
    if (a.type !== "CONVERSATIONS" && b.type === "CONVERSATIONS") return 1
    return 0
  })

  return (
    <div>
      <AdminHeader title="Conversations Live" />
      <div className="p-6 space-y-4">
        <p className="text-xs font-body text-text-faint">
          Attach a Conversations page to run open participation for an event, or open a Q&amp;A
          session for any event without one.
        </p>

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <MessageSquare className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No events yet</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Event</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Conversations Page</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Q&amp;A Sessions</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {sorted.map((event) => (
                  <tr key={event.id} className="hover:bg-bg-card transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-sm font-body text-text-primary">{event.title}</div>
                      <div className="flex items-center gap-1 text-[10px] font-body text-text-faint mt-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(event.date.toISOString())}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body px-2 py-0.5 rounded bg-bg-elevated border border-border-default text-text-dim">
                        {TYPE_LABELS[event.type] ?? event.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {event.conversationsPage ? (
                        <span className="text-[11px] font-body px-2 py-0.5 rounded bg-green-primary/10 border border-green-primary/30 text-green-primary">
                          {event.conversationsPage.result ? "Decided" : "Attached"}
                        </span>
                      ) : (
                        <span className="text-[11px] font-body px-2 py-0.5 rounded bg-border-hover/10 border border-border-hover/30 text-text-dim">
                          Not attached
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{event._count.questionSessions}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {/* Manage always links through — the detail page tolerates a
                          missing ConversationsPage so Q&A-only events (e.g. Impact
                          Lab) can still open/close a session from here. */}
                      <div className="flex items-center justify-end gap-3">
                        {!event.conversationsPage && <AttachPageButton eventId={event.id} />}
                        <Link
                          href={`/admin/conversations/${event.id}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-body text-cyan hover:underline"
                        >
                          Manage
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
