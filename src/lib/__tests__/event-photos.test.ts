import { describe, expect, it, vi } from "vitest"
import { EVENT_ALBUMS, eventImageProps, MOMBASA_BUILD_DAY_PHOTOS } from "@/components/karibu/photos"
import { imageSource } from "@/components/karibu/kit/SiteImage"
import type { Event } from "@/lib/types"
import type { PhotoView } from "@/lib/data"
import { eventGallery, withEventCover } from "../event-photos"
import { resolvePublicPhotos } from "../hidden-photos"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

const visible = resolvePublicPhotos(new Set())
const upload = { id: "uploaded", url: "https://media.claudekenya.org/event.jpg", featured: false } as PhotoView

describe("event photography", () => {
  it.each(EVENT_ALBUMS)("matches the exact dated album for $slug", ({ slug, date, photos }) => {
    const event = { slug, date } as Event
    const page = eventGallery([event], [upload], visible)
    expect(page.map((p) => p.url)).toEqual([...photos.map((p) => p.src), upload.url])
    expect(page[0].event?.slug).toBe(slug)
    expect(withEventCover(event, visible).coverPhoto).toEqual(photos[0])
    const poster = { ...event, posterUrl: "https://example.org/poster.png" }
    expect(eventImageProps(withEventCover(poster, visible))).toMatchObject({ src: poster.posterUrl, filteredPhoto: false })
    for (const other of [{ ...event, slug: "other" }, { ...event, date: "2026-10-31" }]) {
      expect(withEventCover(other, visible).coverPhoto).toBeUndefined()
      expect(eventGallery([other], [], visible)).toEqual([])
    }
    const minusCover = resolvePublicPhotos(new Set([photos[0].src]))
    expect(eventImageProps(withEventCover(event, minusCover))).toMatchObject({
      src: photos[1].src, alt: photos[1].alt, filteredPhoto: true,
    })
    const gone = resolvePublicPhotos(new Set(photos.map((p) => p.src)))
    expect(withEventCover(event, gone).coverPhoto).toBeUndefined()
    expect(eventGallery([event], [upload], gone)).toEqual([upload])
    expect(imageSource(photos[0].src)).toBeNull()
    expect(imageSource("https://www.claudekenya.org" + photos[0].src + "?size=2")).toBeNull()
  })

  it("uses the designated meal photo for Deep Dive when it is visible", () => {
    const event = { slug: "nairobi-meetup-2-deep-dive", date: "2026-02-20" } as Event
    expect(withEventCover(event, visible).coverPhoto?.src).toMatch(/deep-dive\/01\.webp$/)
  })

  it("does not mix the two Mombasa dates or duplicate a legacy reference", () => {
    const event = { slug: "claude-for-everyone-mombasa-mvgeiejs", date: "2026-10-24" } as Event
    const cover = withEventCover(event, visible).coverPhoto!
    const album = eventGallery([event], [{ ...upload, url: cover.src }], visible)
    expect(album).toHaveLength(6)
    expect(album.map((p) => p.url.split("/").at(-1))).toEqual([
      "01.webp", "02.webp", "03.webp", "04.webp", "05.webp", "07.webp",
    ])
    for (const photo of MOMBASA_BUILD_DAY_PHOTOS) {
      expect(album.map((p) => p.url)).not.toContain(photo.src)
      expect(imageSource(photo.src)).toBeNull()
    }
  })
})
