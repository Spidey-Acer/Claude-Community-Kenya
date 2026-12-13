import { prisma } from "@/lib/prisma"
import { resolvePhotoUrls } from "@/lib/gallery/queries"
import { getEventOptions } from "@/lib/events/queries"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { Camera, Plus, CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { requireAdminSession } from "@/lib/auth-helpers"
import { UsSelect } from "@/components/uistacks/UsSelect";

export const dynamic = "force-dynamic"

interface SearchParams {
  event?: string
}

/**
 * Admin listing page for meetup photos.
 * Supports filtering by event via ?event=<eventId> query param.
 */
export default async function PhotosAdminPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requireAdminSession()
  const { event: eventFilter } = await searchParams

  const [photos, events] = await Promise.all([
    prisma.meetupPhoto.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      include: { event: { select: { id: true, title: true } } },
    }),
    getEventOptions(),
  ])

  const filtered = eventFilter
    ? photos.filter(p => p.eventId === eventFilter)
    : photos

  return (
    <div>
      <AdminHeader title="Meetup Photos" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <p className="text-xs font-body text-text-faint">{filtered.length} photo{filtered.length !== 1 ? "s" : ""}</p>
            {/* Event filter */}
            <form method="GET" className="flex items-center gap-2">
              {/*
                No onChange here. This is a Server Component, and React refuses
                to serialise an event handler onto a DOM element from one — it
                throws at render and takes the whole page down, which is what it
                was doing. The handler was a no-op anyway; the Filter button
                below submits the form.
              */}
              <UsSelect
                name="event"
                defaultValue={eventFilter ?? ""}
                className="bg-bg-card border border-border-default rounded px-2 py-1.5 text-[11px] font-body text-text-secondary focus:outline-none focus:border-green-primary/50"
              >
                <option value="">All events</option>
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </UsSelect>
              <button
                type="submit"
                className="px-2 py-1.5 text-[11px] font-body text-text-faint border border-border-default rounded hover:text-text-secondary transition-colors"
              >
                Filter
              </button>
              {eventFilter && (
                <Link href="/admin/photos" className="text-[11px] font-body text-text-faint hover:text-text-secondary transition-colors">
                  Clear
                </Link>
              )}
            </form>
          </div>
          <Link
            href="/admin/photos/new"
            className="flex items-center gap-2 px-3 py-2 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary hover:bg-green-primary/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Upload Photos
          </Link>
        </div>

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Camera className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No photos yet</p>
              <p className="text-xs font-body text-text-faint mt-1">Upload photos from community meetups.</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Photo</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Event</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Caption</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Photographer</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Featured</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Order</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filtered.map((photo) => {
                  const resolved = resolvePhotoUrls(photo)
                  return (
                  <tr key={photo.id} className="hover:bg-bg-card transition-colors">
                    <td className="px-4 py-3">
                      <img
                        src={resolved.thumbnailUrl ?? resolved.url}
                        alt={photo.alt ?? ""}
                        className="h-[60px] w-[60px] object-cover rounded bg-bg-elevated"
                      />
                    </td>
                    <td className="px-4 py-3 text-xs font-body text-text-dim">
                      {photo.event ? photo.event.title : <span className="text-text-faint">— general —</span>}
                    </td>
                    <td className="px-4 py-3 text-xs font-body text-text-dim max-w-[200px]">
                      {photo.caption ? (
                        <span className="truncate block" title={photo.caption}>{photo.caption.slice(0, 60)}{photo.caption.length > 60 ? "…" : ""}</span>
                      ) : (
                        <span className="text-text-faint">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-body text-text-dim">
                      {photo.photographer ?? <span className="text-text-faint">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {photo.featured && <CheckCircle2 className="w-4 h-4 text-green-primary" />}
                    </td>
                    <td className="px-4 py-3 text-xs font-body text-text-faint">{photo.order}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/photos/${photo.id}`}
                        className="text-[11px] font-body text-green-primary hover:underline"
                      >
                        Edit →
                      </Link>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
