import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { Plus } from "lucide-react"
import Link from "next/link"
import { EventsTable } from "./EventsTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

const TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
  CONVERSATIONS: "Conversations",
}

export default async function EventsAdminPage() {
  await requireAdminSession()
  const events = await prisma.event.findMany({
    orderBy: { date: "desc" },
  })

  return (
    <div className="adm-content">
      <PageHeader
        title="Events"
        action={
          <Link href="/admin/events/new" className="adm-btn" data-variant="primary">
            <Plus size={16} aria-hidden="true" />
            New event
          </Link>
        }
      />
      <EventsTable
        events={decodeStored(events).map((e) => ({
          id: e.id,
          title: e.title,
          slug: e.slug,
          type: TYPE_LABELS[e.type] ?? e.type,
          city: e.city,
          status: e.status,
          date: formatDate(e.date.toISOString()),
          featured: e.featured,
        }))}
      />
    </div>
  )
}
