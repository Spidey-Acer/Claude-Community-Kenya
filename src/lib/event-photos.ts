import type { PhotoView } from "@/lib/data"
import type { PublicPhotos } from "@/lib/hidden-photos"
import type { Event } from "@/lib/types"
import { staticPhotoPath } from "@/components/karibu/photos"

/** Only match a dated public record. Similar titles and nearby dates are not an association. */
function albumFor(event: Event, visible: PublicPhotos) {
  return visible.eventAlbums.find((album) => album.slug === event.slug && album.date === event.date)?.photos ?? []
}

/** Cards receive at most one visible photo. Uploaded posters keep priority. */
export function withEventCover(event: Event, visible: PublicPhotos): Event {
  const coverPhoto = event.posterUrl?.trim() ? undefined : albumFor(event, visible)[0]
  return { ...event, coverPhoto }
}

/** Keep existing album uploads and combine them with this event's filtered picks. */
export function eventGallery(events: Event[], uploads: PhotoView[], visible: PublicPhotos): PhotoView[] {
  const picks = events.flatMap((event) =>
    albumFor(event, visible).map(({ src, alt }, i): PhotoView => ({
      id: src,
      url: src,
      thumbnailUrl: null,
      alt,
      caption: null,
      photographer: null,
      featured: i === 0,
      takenAt: null,
      event: {
        slug: event.slug,
        title: event.title,
        date: new Date(event.date + "T00:00:00Z"),
        city: event.city,
      },
      fromR2: false,
    })),
  )
  const paths = new Set(picks.map((p) => p.url))
  const other = uploads.filter((p) =>
    ![p.url, p.thumbnailUrl].some((url) => url && paths.has(staticPhotoPath(url) ?? url)),
  )
  return [...picks, ...other].sort((a, b) => Number(b.featured) - Number(a.featured))
}
