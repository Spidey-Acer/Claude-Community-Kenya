import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import { formatDate } from "@/lib/utils"
import { Calendar, Plus } from "lucide-react"
import Link from "next/link"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career Talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
}

export default async function EventsAdminPage() {
  await requireAdminSession()
  const events = await prisma.event.findMany({
    orderBy: { date: "desc" },
  })

  return (
    <div>
      <AdminHeader title="Events" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-body text-text-faint">{events.length} events total</p>
          <Link
            href="/admin/events/new"
            className="flex items-center gap-2 px-3 py-2 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body text-green-primary transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            New Event
          </Link>
        </div>

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Calendar className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No events found</p>
              <p className="text-xs font-body text-text-faint mt-1">Run the seed script to populate events</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Event</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">City</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Featured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-bg-card transition-colors cursor-pointer group">
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block">
                        <div className="text-sm font-body text-text-primary group-hover:text-green-primary transition-colors">{event.title}</div>
                        <div className="text-[11px] font-body text-text-faint">/events/{event.slug}</div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block text-[11px] font-body text-text-dim">{TYPE_LABELS[event.type] ?? event.type}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block text-[11px] font-body text-text-dim">{event.city}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block">
                        <StatusBadge status={event.status} />
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block text-[11px] font-body text-text-faint">{formatDate(event.date.toISOString())}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/events/${event.id}`} className="block">
                        <span className={`text-[11px] font-body ${event.featured ? "text-green-primary" : "text-text-faint"}`}>
                          {event.featured ? "Yes" : "\u2014"}
                        </span>
                      </Link>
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
