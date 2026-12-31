import { PageHeader } from "@/components/admin/ui/PageHeader"
import { adminCan } from "@/components/admin/ui/admin-can"
import { settle } from "@/components/admin/ui/settle"
import { getSeason } from "@/components/admin/ui/dashboard-data"
import { EventsBand } from "@/components/admin/ui/programme-bands"
import { eventsByCity, eventsByKind } from "@/components/admin/ui/programme-data"
import { EVENT_TYPE_LABELS } from "./labels"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { Plus } from "lucide-react"
import Link from "next/link"
import { EventsTable } from "./EventsTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function EventsAdminPage() {
  await requireAdminSession()
  const can = await adminCan()
  const now = new Date()
  const [events, season, cities, kinds] = await Promise.all([
    prisma.event.findMany({ orderBy: { date: "desc" } }),
    settle(getSeason(can, now)),
    settle(eventsByCity(can)),
    settle(eventsByKind(can)),
  ])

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
      <EventsBand now={now} season={season} cities={cities} kinds={kinds} />
      <EventsTable
        events={decodeStored(events).map((e) => ({
          id: e.id,
          title: e.title,
          slug: e.slug,
          type: EVENT_TYPE_LABELS[e.type] ?? e.type,
          city: e.city,
          status: e.status,
          date: formatDate(e.date.toISOString()),
          featured: e.featured,
        }))}
      />
    </div>
  )
}
