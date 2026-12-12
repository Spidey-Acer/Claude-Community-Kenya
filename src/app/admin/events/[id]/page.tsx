import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { StatusBadge } from "@/components/admin/StatusBadge"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { ArrowLeft, Edit, ExternalLink, Calendar, MapPin, Clock, Users } from "lucide-react"
import { DeleteEventButton } from "@/components/admin/DeleteEventButton"
import { GuestListUpload } from "@/components/admin/GuestListUpload"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

const TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career Talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const event = await prisma.event.findUnique({ where: { id } })
  if (!event) notFound()

  const highlights = (event.highlights as string[] | null) ?? []
  const agenda = (event.agenda as string[] | null) ?? []
  const prizes = (event.prizes as string[] | null) ?? []
  const rules = (event.rules as string[] | null) ?? []

  return (
    <div>
      <AdminHeader title="Event Details" />
      <div className="p-6 max-w-4xl space-y-4">
        {/* Back + Status */}
        <div className="flex items-center justify-between">
          <Link href="/admin/events" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to events
          </Link>
          <div className="flex items-center gap-2">
            <StatusBadge status={event.status} />
            {event.featured && (
              <span className="text-[10px] font-body px-2 py-0.5 rounded bg-green-primary/10 border border-green-primary/30 text-green-primary">
                Featured
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Event Info */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Event Info</h2>
              <h1 className="text-base font-body font-bold text-text-primary mb-2">{event.title}</h1>
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <span className="text-[11px] font-body px-2 py-0.5 rounded bg-bg-elevated border border-border-default text-text-dim">
                  {TYPE_LABELS[event.type] ?? event.type}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-body text-text-faint">
                  <MapPin className="w-3 h-3" />
                  {event.venue}, {event.city}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-body text-text-faint">
                  <Calendar className="w-3 h-3" />
                  {formatDate(event.date.toISOString())}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-body text-text-faint">
                  <Clock className="w-3 h-3" />
                  {event.time}
                </span>
                {event.attendeeCount !== null && (
                  <span className="flex items-center gap-1 text-[11px] font-body text-text-faint">
                    <Users className="w-3 h-3" />
                    {event.attendeeCount} attendees
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Description</div>
                <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>
              {event.fullDescription && (
                <div className="space-y-1.5 mt-4">
                  <div className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Full Description</div>
                  <p className="text-sm font-mono text-text-secondary leading-relaxed whitespace-pre-wrap">{event.fullDescription}</p>
                </div>
              )}
            </div>

            {/* Agenda */}
            {agenda.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Agenda</h2>
                <ol className="space-y-2 list-decimal list-inside">
                  {agenda.map((item, i) => (
                    <li key={i} className="text-sm font-body text-text-secondary leading-relaxed">{item}</li>
                  ))}
                </ol>
              </div>
            )}

            {/* Highlights */}
            {highlights.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Highlights</h2>
                <div className="flex flex-wrap gap-2">
                  {highlights.map((item, i) => (
                    <span key={i} className="text-[11px] font-body px-2.5 py-1 rounded bg-bg-elevated border border-border-default text-text-dim">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Prizes */}
            {prizes.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Prizes</h2>
                <ul className="space-y-1.5">
                  {prizes.map((item, i) => (
                    <li key={i} className="text-sm font-body text-text-secondary leading-relaxed flex items-start gap-2">
                      <span className="text-green-primary mt-0.5">&#x2022;</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Rules */}
            {rules.length > 0 && (
              <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
                <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Rules</h2>
                <ol className="space-y-1.5 list-decimal list-inside">
                  {rules.map((item, i) => (
                    <li key={i} className="text-sm font-body text-text-secondary leading-relaxed">{item}</li>
                  ))}
                </ol>
              </div>
            )}

            {/* Attending card guest list (hashed emails, expires 2 days after the event) */}
            <GuestListUpload eventId={event.id} eventTitle={event.title} />
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Actions */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Actions</h2>
              <div className="space-y-2">
                <Link
                  href={`/admin/events/${event.id}/edit`}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-cyan/10 hover:bg-cyan/20 border border-cyan/30 rounded text-[11px] font-body font-semibold text-cyan transition-all"
                >
                  <Edit className="w-3 h-3" />
                  Edit Event
                </Link>
                <DeleteEventButton id={event.id} title={event.title} />
              </div>
            </div>

            {/* Links */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Links</h2>
              <div className="space-y-2">
                {event.registrationUrl && (
                  <a href={event.registrationUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    Registration
                  </a>
                )}
                {event.lumaUrl && (
                  <a href={event.lumaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    Luma Page
                  </a>
                )}
                {event.photosUrl && (
                  <a href={event.photosUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] font-body text-cyan hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    Photos
                  </a>
                )}
                <Link href={`/events/${event.slug}`} className="flex items-center gap-2 text-[11px] font-body text-text-dim hover:text-cyan transition-colors">
                  <ExternalLink className="w-3 h-3" />
                  Public page
                </Link>
              </div>
            </div>

            {/* Meta */}
            <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
              <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">Metadata</h2>
              <div className="space-y-1.5 text-[11px] font-body">
                <div className="flex justify-between">
                  <span className="text-text-faint">Status</span>
                  <StatusBadge status={event.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Type</span>
                  <span className="text-text-dim">{TYPE_LABELS[event.type] ?? event.type}</span>
                </div>
                {event.host && (
                  <div className="flex justify-between">
                    <span className="text-text-faint">Host</span>
                    <span className="text-text-dim">{event.host}</span>
                  </div>
                )}
                {event.partnerOrg && (
                  <div className="flex justify-between">
                    <span className="text-text-faint">Venue & hosts</span>
                    <span className="text-text-dim">{event.partnerOrg}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-text-faint">Slug</span>
                  <span className="text-text-faint text-[10px]">{event.slug}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Created</span>
                  <span className="text-text-dim">{formatDate(event.createdAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">Updated</span>
                  <span className="text-text-dim">{formatDate(event.updatedAt.toISOString())}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-faint">ID</span>
                  <span className="text-text-faint text-[10px]">{event.id.slice(0, 12)}...</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
