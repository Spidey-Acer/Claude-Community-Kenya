import type { PhotoView } from "@/lib/gallery/queries";

export {
  communityPhoto,
  FLAG_PHOTOS,
  MASTHEAD_PHOTOS,
  FIRST_MEETUP_PHOTO,
  PUBLIC_STATIC_PHOTOS,
} from "@/lib/gallery/static-photos";

/**
 * An event's cover photo — but only its own. There used to be a pooled
 * fallback here that handed an event with no posterUrl a photo from a
 * shared community pool, indexed by card position. That meant a real photo
 * of real people at one meetup could end up captioned with a *different*
 * event's name — which is exactly what happened on the live site (a
 * Mombasa crowd shown as the Nairobi hackathon). A stock-photo-style
 * misattribution, except the photo was real, which made it worse.
 *
 * So: no fallback. If an event has no posterUrl, render
 * `<EventCoverPlaceholder />` instead of a photo. Do not reinstate a pool
 * here — add the event's real poster instead.
 */
export function eventCover(posterUrl: string | undefined | null): string | null {
  return posterUrl ?? null;
}

/**
 * Photos for the /about "community life" strip: only photos that belong to no
 * event, featured first (stable within each group), at most `max`.
 */
export function communityLifePhotos(photos: PhotoView[], max = 8): PhotoView[] {
  const eventless = photos.filter((photo) => photo.event == null);
  return [
    ...eventless.filter((photo) => photo.featured),
    ...eventless.filter((photo) => !photo.featured),
  ].slice(0, max);
}
