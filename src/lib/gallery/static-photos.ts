/**
 * The static site photos, re-exported from the one registry in
 * src/components/karibu/photos.ts (which also carries the home cover's
 * HERO_PHOTOS and the generated list behind it). Both import paths resolve
 * to the same lists, so a hidden photo is hidden everywhere and the
 * hidden-photos test still has a single file to check.
 */
export {
  communityPhoto,
  FIRST_MEETUP_PHOTO,
  FLAG_PHOTOS,
  HERO_PHOTOS,
  MASTHEAD_PHOTOS,
  PUBLIC_STATIC_PHOTOS,
} from "@/components/karibu/photos"
