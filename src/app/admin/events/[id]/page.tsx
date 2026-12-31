import { notFound } from "next/navigation"
import Link from "next/link"
import { ExternalLink, Pencil } from "lucide-react"
import { DeleteEventButton } from "@/components/admin/DeleteEventButton"
import { GuestListUpload } from "@/components/admin/GuestListUpload"
import { Facts } from "@/components/admin/content/Facts"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { eventDeleteImpact } from "@/lib/admin/events"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { formatDate } from "@/lib/utils"
import { goesWithEvent } from "../goes-with"
import { EVENT_TYPE_LABELS } from "../labels"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const row = await prisma.event.findUnique({ where: { id } })
  if (!row) notFound()
  const event = decodeStored(row)
  const impact = await eventDeleteImpact(id, prisma)

  const list = (value: unknown) => (value as string[] | null) ?? []
  const lists = [
    ["Agenda", list(event.agenda)],
    ["Highlights", list(event.highlights)],
    ["Prizes", list(event.prizes)],
    ["Rules", list(event.rules)],
  ] as const
  const links = [
    ["Registration", event.registrationUrl],
    ["Luma page", event.lumaUrl],
    ["Photos", event.photosUrl],
    ["Public page", `/events/${event.slug}`],
  ] as const

  return (
    <div className="adm-content">
      <PageHeader
        title={event.title}
        description={`${formatDate(event.date.toISOString())} · ${event.time}`}
        action={
          <Link href={`/admin/events/${event.id}/edit`} className="adm-btn" data-variant="primary">
            <Pencil size={16} aria-hidden="true" />
            Edit event
          </Link>
        }
      />
      <RecordLayout
        summary={
          <div className="grid gap-4">
            <Panel title="Facts">
              <Facts
                items={[
                  ["Status", <StatusBadge key="s" status={event.status} />],
                  ["Type", EVENT_TYPE_LABELS[event.type] ?? event.type],
                  ["Venue", `${event.venue}, ${event.city}`],
                  ["Signed up", event.attendeeCount],
                  ["Capacity", event.capacity],
                  ["Featured", event.featured ? "Yes" : "No"],
                  ["Host", event.host],
                  ["With thanks to", event.partnerOrg],
                  ["Slug", <span key="g" className="font-mono">{event.slug}</span>],
                  ["Updated", formatDate(event.updatedAt.toISOString())],
                ]}
              />
            </Panel>
            <Panel title="Links">
              <ul className="grid">
                {links.map(([label, href]) =>
                  href ? (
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
          </div>
        }
      >
        <div className="grid gap-4">
          {event.posterUrl && (
            <Panel title="Poster">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
              <img src={event.posterUrl} alt="Event poster" className="w-full max-w-xs rounded" />
            </Panel>
          )}
          <Panel title="Description">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{event.description}</p>
            {event.fullDescription && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">{event.fullDescription}</p>}
          </Panel>
          {lists.map(([title, items]) =>
            items.length ? (
              <Panel key={title} title={title}>
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  {items.map((item, i) => <li key={i} className="break-words">{item}</li>)}
                </ol>
              </Panel>
            ) : null,
          )}
          <GuestListUpload eventId={event.id} eventTitle={event.title} />
          <div className="justify-self-start">
            <DeleteEventButton id={event.id} title={event.title} goesWith={impact.ok ? goesWithEvent(impact.record) : []} />
          </div>
        </div>
      </RecordLayout>
    </div>
  )
}
