import { eventCover } from "@/components/karibu/photos";
import { withEventCover } from "@/lib/event-photos";
import type { Event } from "@/lib/types";
import type { PublicPhotos } from "@/lib/hidden-photos";
import { HEALTH_LAB_COHORT } from "@/components/karibu/photos";

/**
 * The takedown-filtered photos with the Health Lab, Karura and Mombasa Build Day sets
 * filed under their own events, so the event pages find them like any album.
 */
export function withNamedAlbums(visible: PublicPhotos): PublicPhotos {
  return {
    ...visible,
    eventAlbums: [
      ...visible.eventAlbums,
      { slug: HEALTH_LAB_COHORT, date: "2026-11-28", photos: visible.healthLab },
      { slug: "touch-grass-at-karura-2026-11", date: "2026-11-15", photos: visible.karura },
      { slug: "mombasa-claude-55-build-day-my1lnner", date: "2026-10-31", photos: visible.mombasaBuildDay },
    ],
  };
}

/** A photo from the room leads; the poster only stands in when there is none. */
export function leadWithPhoto(event: Event, visible: PublicPhotos): Event {
  const withPhoto = withEventCover({ ...event, posterUrl: undefined }, visible);
  return withPhoto.coverPhoto ? withPhoto : event;
}

/** The uploaded poster an event page shows further down: only when a photo leads, so it is never shown twice. */
export function secondaryPoster(event: Event, lead: Event): string | null {
  return lead.coverPhoto ? eventCover(event.posterUrl) : null;
}
