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
 * Album uploads are deleted at /admin/photos/[id]. Legacy album rows
 * referencing registered site photos also obey the static takedown list.
 */
import { cache } from "react"
import { prisma } from "@/lib/prisma"
import {
  staticPhotoPath,
  EVENT_ALBUMS,
  FIRST_MEETUP_PHOTO,
  FLAG_PHOTOS,
  HEALTH_LAB_PHOTOS,
  KARURA_PHOTOS,
  MOMBASA_BUILD_DAY_PHOTOS,
  type StaticPhoto,
  MASTHEAD_PHOTOS,
  PUBLIC_STATIC_PHOTOS,
  RETIRED_PHOTOS,
  SAME_PHOTO_GROUPS,
} from "@/components/karibu/photos"

/** Every static photo the public site shows, with hidden ones left out. */
export interface PublicPhotos {
  /** Home hero ribbon. Empty when every flag photo is hidden. */
  flag: string[]
  /** Masthead photo per page; null renders the masthead without a photo. */
  masthead: { about: string | null; blog: string | null; faq: string | null; join: string | null }
  /** "How CCK started" on /about; null leaves the photo out. */
  firstMeetup: string | null
  /** Visible recap photos in cover order. Empty if all are hidden or the read fails. */
  healthLab: StaticPhoto[]
  /** The Karura walk has its own gallery, separate from unassigned community photos. */
  karura: StaticPhoto[]
  eventAlbums: { slug: string; date: string; photos: StaticPhoto[] }[]
  mombasaBuildDay: StaticPhoto[]
}

const KNOWN_PHOTOS: ReadonlySet<string> = new Set(PUBLIC_STATIC_PHOTOS)

/** True only for a path in the static photo registry. */
export function isPublicStaticPhoto(src: string): boolean {
  return KNOWN_PHOTOS.has(src)
}

/** Direct records let the admin distinguish a hide button from an inherited hide. */
export async function getDirectHiddenPhotoSrcs(): Promise<Set<string>> {
  const rows = await prisma.hiddenPhoto.findMany({ select: { src: true } })
  return new Set(rows.map((row) => row.src))
}

/** Include old filenames and related frames without writing extra database rows. */
export function expandHiddenPhotos(direct: ReadonlySet<string>): Set<string> {
  const hidden = new Set(direct)
  for (const [retired, current] of RETIRED_PHOTOS) {
    if (direct.has(retired)) hidden.add(current)
  }
  for (const group of SAME_PHOTO_GROUPS) {
    if (group.some((src) => hidden.has(src))) {
      for (const src of group) hidden.add(src)
    }
  }
  return hidden
}

/** How many of the site's own photos are hidden, out of all of them (admin figure). */
export async function countHiddenSitePhotos(): Promise<{ hidden: number; of: number }> {
  const hidden = expandHiddenPhotos(await getDirectHiddenPhotoSrcs())
  return { hidden: PUBLIC_STATIC_PHOTOS.filter((src) => hidden.has(src)).length, of: PUBLIC_STATIC_PHOTOS.length }
}

/** Public readers must honour the full set, including legacy album references. */
export async function getHiddenPhotoSrcs(): Promise<Set<string>> {
  return expandHiddenPhotos(await getDirectHiddenPhotoSrcs())
}

export function visiblePhotos(list: readonly string[], hidden: ReadonlySet<string>): string[] {
  return list.filter((src) => !hidden.has(src))
}

export function visiblePhoto(src: string, hidden: ReadonlySet<string>): string | null {
  return hidden.has(src) ? null : src
}

/** Pure: the public photo slots with every hidden path removed. */
export function resolvePublicPhotos(direct: ReadonlySet<string>): PublicPhotos {
  const hidden = expandHiddenPhotos(direct)
  return {
    flag: visiblePhotos(FLAG_PHOTOS, hidden),
    healthLab: HEALTH_LAB_PHOTOS.filter((photo) => !hidden.has(photo.src)),
    karura: KARURA_PHOTOS.filter((photo) => !hidden.has(photo.src)),
    eventAlbums: EVENT_ALBUMS.map((album) => ({
      ...album,
      photos: album.photos.filter((photo) => !hidden.has(photo.src)),
    })).filter((album) => album.photos.length > 0),
    mombasaBuildDay: MOMBASA_BUILD_DAY_PHOTOS.filter((photo) => !hidden.has(photo.src)),
    masthead: {
      about: visiblePhoto(MASTHEAD_PHOTOS.about, hidden),
      blog: visiblePhoto(MASTHEAD_PHOTOS.blog, hidden),
      faq: visiblePhoto(MASTHEAD_PHOTOS.faq, hidden),
      join: visiblePhoto(MASTHEAD_PHOTOS.join, hidden),
    },
    firstMeetup: visiblePhoto(FIRST_MEETUP_PHOTO, hidden),
  }
}

/**
 * Some old MeetupPhoto records point back into the static registry. A match
 * on either rendition suppresses the whole row, including its lightbox URL.
 * Independent uploads keep their normal album deletion policy.
 */
export async function filterAlbumPhotos<T extends { url: string; thumbnailUrl: string | null; storageKey: string | null }>(
  rows: T[],
): Promise<T[]> {
  // Keep the event-specific alt text and captions. Only replace the image paths.
  function publicPath(src: string | null) {
    const path = src && staticPhotoPath(src)
    return path ? RETIRED_PHOTOS.get(path) ?? path : null
  }
  const references = rows.map((row) => row.storageKey ? null : {
    url: publicPath(row.url),
    thumbnailUrl: publicPath(row.thumbnailUrl),
  })
  if (!references.some((ref) => ref?.url || ref?.thumbnailUrl)) return rows

  const hidden = await getHiddenPhotoSrcs().catch((error) => {
    console.error("[HiddenPhotos] Could not check legacy album references:", error)
    return KNOWN_PHOTOS
  })
  return rows.flatMap((row, i) => {
    const ref = references[i]
    if (!ref?.url && !ref?.thumbnailUrl) return [row]
    if ([ref.url, ref.thumbnailUrl].some((path) => path && (!isPublicStaticPhoto(path) || hidden.has(path)))) return []
    return [{ ...row, url: ref.url ?? row.url, thumbnailUrl: ref.thumbnailUrl ?? row.thumbnailUrl }]
  })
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
