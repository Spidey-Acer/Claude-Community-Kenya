import { prisma } from "@/lib/prisma"
import { publicUrl, variantKey } from "@/lib/gallery/r2"

export interface PhotoView {
  id: string
  url: string
  thumbnailUrl: string | null
  alt: string | null
  caption: string | null
  photographer: string | null
  featured: boolean
  takenAt: Date | null
  event: { slug: string; title: string; date: Date; city: string } | null
  fromR2: boolean
}

export function resolvePhotoUrls(row: {
  storageKey: string | null
  url: string
  thumbnailUrl: string | null
}): { url: string; thumbnailUrl: string | null; fromR2: boolean } {
  if (!row.storageKey) {
    return { url: row.url, thumbnailUrl: row.thumbnailUrl, fromR2: false }
  }
  return {
    url: publicUrl(variantKey(row.storageKey, "full")),
    thumbnailUrl: publicUrl(variantKey(row.storageKey, "thumb")),
    fromR2: true,
  }
}

interface GetGalleryOptions {
  limit?: number
  eventSlug?: string
  featuredOnly?: boolean
}

export async function getGalleryPhotos(
  options: GetGalleryOptions = {},
): Promise<PhotoView[]> {
  const { limit, eventSlug, featuredOnly } = options
  const rows = await prisma.meetupPhoto.findMany({
    where: {
      ...(eventSlug ? { event: { slug: eventSlug } } : {}),
      ...(featuredOnly ? { featured: true } : {}),
    },
    include: {
      event: {
        select: { slug: true, title: true, date: true, city: true },
      },
    },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { takenAt: "desc" }, { createdAt: "desc" }],
    ...(limit ? { take: limit } : {}),
  })

  return rows.map((p) => ({
    id: p.id,
    ...resolvePhotoUrls(p),
    alt: p.alt,
    caption: p.caption,
    photographer: p.photographer,
    featured: p.featured,
    takenAt: p.takenAt,
    event: p.event
      ? {
          slug: p.event.slug,
          title: p.event.title,
          date: p.event.date,
          city: p.event.city,
        }
      : null,
  }))
}

export async function getEventPhotos(slug: string): Promise<PhotoView[]> {
  return getGalleryPhotos({ eventSlug: slug })
}

export interface GalleryAlbum {
  slug: string
  title: string
  date: Date
  city: string
  count: number
  coverUrl: string | null
  coverFromR2: boolean
  bundleBytes: number | null
}

/**
 * One album per event that has photos, newest first, with its cover (the
 * featured photo, else the first in order). Read by the redesign repository
 * for the gallery index.
 */
export async function getGalleryAlbums(): Promise<GalleryAlbum[]> {
  const events = await prisma.event.findMany({
    where: { photos: { some: {} } },
    select: {
      id: true,
      slug: true,
      title: true,
      date: true,
      city: true,
      bundleBytes: true,
      _count: { select: { photos: true } },
    },
    orderBy: { date: "desc" },
  })
  if (events.length === 0) return []

  const covers = await prisma.meetupPhoto.findMany({
    where: { eventId: { in: events.map((e) => e.id) } },
    select: { eventId: true, storageKey: true, url: true, thumbnailUrl: true, featured: true },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { createdAt: "asc" }],
  })

  const coverByEvent = new Map<string, (typeof covers)[number]>()
  for (const c of covers) {
    if (c.eventId && !coverByEvent.has(c.eventId)) coverByEvent.set(c.eventId, c)
  }

  return events.map((e) => {
    const cover = coverByEvent.get(e.id)
    const resolved = cover ? resolvePhotoUrls(cover) : null
    return {
      slug: e.slug,
      title: e.title,
      date: e.date,
      city: e.city,
      count: e._count.photos,
      coverUrl: resolved ? resolved.thumbnailUrl ?? resolved.url : null,
      coverFromR2: resolved?.fromR2 ?? false,
      bundleBytes: e.bundleBytes,
    }
  })
}
