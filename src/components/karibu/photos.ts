import type { PhotoView } from "@/lib/data";

/**
 * Shared real-photo helpers for the Karibu pages.
 *
 * Optimized event photos live in /public/images/community (see _manifest.json).
 */

export const HERO_PHOTO = "/images/community/hero-crowd.webp";

/**
 * What HERO_PHOTO actually depicts. Rendered as a visible credit on the hero,
 * because an announcement chip sits on this photo and without a credit the
 * chip reads as a caption — which is how a Mombasa crowd spent a week on the
 * homepage implying it was a Nairobi hackathon. If you swap the photo above,
 * update this line in the same commit.
 */
export const HERO_PHOTO_CREDIT = "Mombasa AI & Career Talk";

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
].map((name) => `/images/community/${name}.webp`);

/** Portrait/gallery photos for the community-in-action collage. */
export const GALLERY_PHOTOS = {
  tall: "/images/community/mural-laptops.webp",
  topRight: "/images/community/audience.webp",
  bottomRight: "/images/community/group-standing.webp",
} as const;

/** The founding meetup photo — "Who we are" on home and /about. */
export const FIRST_MEETUP_PHOTO = "/images/community/first-meetup.webp";

/** Poster for the "Community in action" phone-framed reel slot. No video
 * file exists yet (2026-09-05 spec, Decision 2) — this is the still shown
 * until one does. */
export const REEL_POSTER_PHOTO = GALLERY_PHOTOS.tall;

/**
 * "Faces of the community" grid — every real, already-optimized event photo
 * on disk (see /public/images/community). All 12 are named tiles, not a
 * pool indexed by position, so each keeps a caption that's actually true of
 * it.
 */
export const FACES_PHOTOS: { src: string; alt: string }[] = [
  { src: "/images/community/audience.webp", alt: "An engaged audience at a CCK meetup" },
  { src: "/images/community/laptops.webp", alt: "Members building on their laptops at a CCK event" },
  { src: "/images/community/group-standing.webp", alt: "A CCK community group photo" },
  { src: "/images/community/mombasa-1.webp", alt: "Attendees at a CCK Mombasa event" },
  { src: "/images/community/presenting.webp", alt: "A member presenting at a CCK event" },
  { src: "/images/community/workshop-room.webp", alt: "A full room at a CCK workshop" },
  { src: "/images/community/networking.webp", alt: "Members networking between sessions" },
  { src: "/images/community/duo.webp", alt: "Two members working together at a CCK event" },
  { src: "/images/community/mic-question.webp", alt: "A member asking a question at a CCK event" },
  { src: "/images/community/crowd-nairobi.webp", alt: "A crowd at a CCK Nairobi event" },
  { src: "/images/community/founder-talk.webp", alt: "Peter Kibet speaking at a CCK event" },
  { src: "/images/community/mombasa-2.webp", alt: "Attendees at a CCK Mombasa event" },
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
