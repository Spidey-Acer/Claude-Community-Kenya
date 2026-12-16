/**
 * Static site photos an admin has hidden (Part B of the photo removal work).
 *
 * Public pages get their static photos only through loadPublicPhotos(), which
 * drops every path listed in the hidden_photos table. It fails closed: if the
 * table cannot be read, every static photo is treated as hidden, so the page
 * still renders, without photos. There is no cached copy to fall back on
 * (the root layout reads cookies, so every public page renders per request),
 * and a database outage must never bring a hidden photo back.
 *
 * Album photos (meetup_photos) are not handled here: an admin deletes those
 * from /admin/photos/[id].
 */
import { cache } from "react"
import { prisma } from "@/lib/prisma"
import {
  FIRST_MEETUP_PHOTO,
  FLAG_PHOTOS,
  MASTHEAD_PHOTOS,
  PUBLIC_STATIC_PHOTOS,
} from "@/components/karibu/photos"

/** Every static photo the public site shows, with hidden ones left out. */
export interface PublicPhotos {
  /** Home hero ribbon. Empty when every flag photo is hidden. */
  flag: string[]
  /** Masthead photo per page; null renders the masthead without a photo. */
  masthead: { about: string | null; blog: string | null; faq: string | null; join: string | null }
  /** "How CCK started" on /about; null leaves the photo out. */
  firstMeetup: string | null
}

const KNOWN_PHOTOS: ReadonlySet<string> = new Set(PUBLIC_STATIC_PHOTOS)

/** True only for a path in the static photo registry. */
export function isPublicStaticPhoto(src: string): boolean {
  return KNOWN_PHOTOS.has(src)
}

/** The hidden paths. One primary-key scan of a table of a handful of rows. */
export async function getHiddenPhotoSrcs(): Promise<Set<string>> {
  const rows = await prisma.hiddenPhoto.findMany({ select: { src: true } })
  return new Set(rows.map((row) => row.src))
}

export function visiblePhotos(list: readonly string[], hidden: ReadonlySet<string>): string[] {
  return list.filter((src) => !hidden.has(src))
}

export function visiblePhoto(src: string, hidden: ReadonlySet<string>): string | null {
  return hidden.has(src) ? null : src
}

/** Pure: the public photo slots with every hidden path removed. */
export function resolvePublicPhotos(hidden: ReadonlySet<string>): PublicPhotos {
  return {
    flag: visiblePhotos(FLAG_PHOTOS, hidden),
    masthead: {
      about: visiblePhoto(MASTHEAD_PHOTOS.about, hidden),
      blog: visiblePhoto(MASTHEAD_PHOTOS.blog, hidden),
      faq: visiblePhoto(MASTHEAD_PHOTOS.faq, hidden),
      join: visiblePhoto(MASTHEAD_PHOTOS.join, hidden),
    },
    firstMeetup: visiblePhoto(FIRST_MEETUP_PHOTO, hidden),
  }
}

// Share one scan across a request's masthead, blog cards, article and metadata.
// null means the list was unavailable, so no static photo may be shown.
export const loadHiddenPhotoSrcs = cache(async (): Promise<ReadonlySet<string> | null> => {
  try {
    return await getHiddenPhotoSrcs()
  } catch (error) {
    console.error("[HiddenPhotos] Could not read hidden_photos; hiding every static photo:", error)
    return null
  }
})

export async function loadPublicPhotos(): Promise<PublicPhotos> {
  return resolvePublicPhotos((await loadHiddenPhotoSrcs()) ?? KNOWN_PHOTOS)
}
