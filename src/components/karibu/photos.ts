import type { PhotoView } from "@/lib/gallery/queries";
import { HERO_PHOTO_NAMES } from "./generated/hero-photos";

/**
 * The registry of every static site photo (the files in
 * /public/images/community). Public pages never use one of these paths
 * directly: they get them through loadPublicPhotos() in
 * src/lib/hidden-photos.ts, which leaves out any photo an admin has hidden
 * at /admin/photos/hidden. A test fails if a path under /images/community
 * appears anywhere else in src, so a new photo cannot skip that filter.
 */

export function communityPhoto(name: string): string {
  return `/images/community/${name}.webp`;
}

/**
 * The home hero's waving photo ribbon (PhotoFlag): 48 real event photos, so
 * the ribbon fills 16 columns of 3 with each photo once. The 16 original
 * community photos plus 32 album photos picked on 9 Dec 2026 (crowds and
 * workshops only: no children, no single face filling the frame, EXIF
 * stripped). Ordered round-robin by event so neighbouring tiles differ.
 * Anyone can ask for theirs to come off via /photos/remove.
 */
export const FLAG_PHOTOS: readonly string[] = [
  "hero-crowd",
  "flag-a31",
  "flag-b9",
  "flag-c7",
  "flag-d4",
  "flag-e5",
  "flag-f4",
  "flag-g4",
  "flag-h1",
  "flag-i2",
  "laptops",
  "flag-a53",
  "flag-b27",
  "flag-c13",
  "flag-d9",
  "flag-f15",
  "flag-g6",
  "flag-h12",
  "flag-i8",
  "mic-question",
  "flag-a71",
  "flag-b53",
  "flag-c54",
  "flag-d17",
  "flag-f23",
  "flag-h65",
  "flag-i26",
  "mombasa-1",
  "flag-a97",
  "flag-b62",
  "flag-d20",
  "flag-f44",
  "flag-h115",
  "flag-i27",
  "workshop-room",
  "flag-a113",
  "flag-h171",
  "duo",
  "crowd-nairobi",
  "presenting",
  "networking",
  "first-meetup",
  "mural-laptops",
  "audience",
  "founder-talk",
  "mombasa-2",
  "group-standing",
  "workshop-space",
].map(communityPhoto);

/**
 * The home cover's sliding columns (CoverHero): every photo from the Build
 * Day and Impact Lab albums and the community Drive folder, cut to one 2:3
 * size with the metadata stripped by scripts/karibu/hero-photos.ts, which
 * also writes the generated name list. Anyone can ask for theirs to come
 * off via /photos/remove; an admin hides it at /admin/photos/hidden.
 */
export const HERO_PHOTOS: readonly string[] = HERO_PHOTO_NAMES.map(communityPhoto);

/** The photo beside each page's masthead title. */
export const MASTHEAD_PHOTOS = {
  about: communityPhoto("founder-talk"),
  blog: communityPhoto("presenting"),
  faq: communityPhoto("mic-question"),
  join: communityPhoto("workshop-room"),
} as const;

/** The founding meetup photo: "How CCK started" on /about. */
export const FIRST_MEETUP_PHOTO = communityPhoto("first-meetup");

/** Every static photo a public page can show, each once. */
export const PUBLIC_STATIC_PHOTOS: readonly string[] = [
  ...new Set([...FLAG_PHOTOS, ...HERO_PHOTOS, ...Object.values(MASTHEAD_PHOTOS), FIRST_MEETUP_PHOTO]),
];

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
