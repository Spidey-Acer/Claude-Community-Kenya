import { Plus } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { adminCan } from "@/components/admin/ui/admin-can"
import { settle } from "@/components/admin/ui/settle"
import { PhotosBand } from "@/components/admin/ui/programme-bands"
import { hiddenSitePhotos, photosByEvent } from "@/components/admin/ui/programme-data"
import { requireAdminSession } from "@/lib/auth-helpers"
import { resolvePhotoUrls } from "@/lib/data"
import { prisma } from "@/lib/prisma"
import { PhotosTable } from "./PhotosTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function PhotosAdminPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  await requireAdminSession()
  const { event = "" } = await searchParams
  const can = await adminCan()
  const [photos, events, perEvent, hidden] = await Promise.all([
    prisma.meetupPhoto.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      include: { event: { select: { title: true } } },
    }),
    prisma.event.findMany({ orderBy: { date: "desc" }, select: { id: true, title: true } }),
    settle(photosByEvent(can)),
    settle(hiddenSitePhotos(can)),
  ])

  return (
    <div className="adm-content">
      <PageHeader
        title="Photos"
        description={<Link href="/admin/photos/hidden" className="adm-link">Hidden site photos</Link>}
        action={
          <Link href="/admin/photos/new" className="adm-btn" data-variant="primary">
            <Plus size={16} aria-hidden="true" />
            Upload photos
          </Link>
        }
      />
      <PhotosBand titles={new Map(decodeStored(events).map((e) => [e.id, e.title]))} photos={perEvent} hidden={hidden} />
      <PhotosTable
        events={decodeStored(events)}
        initialEvent={event}
        photos={decodeStored(photos).map((photo) => {
          const resolved = resolvePhotoUrls(photo)
          return {
            id: photo.id,
            src: resolved.thumbnailUrl ?? resolved.url,
            alt: photo.alt ?? "",
            eventId: photo.eventId ?? "",
            event: photo.event?.title ?? "No event",
            caption: photo.caption ?? "",
            photographer: photo.photographer ?? "",
            featured: photo.featured,
            order: photo.order,
          }
        })}
      />
    </div>
  )
}
