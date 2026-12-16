// Hidden site photos must be gone from every public photo slot, and public
// pages may only get static photos through loadPublicPhotos().

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: { hiddenPhoto: { findMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import {
  EVENT_ALBUMS,
  FIRST_MEETUP_PHOTO,
  FLAG_PHOTOS,
  HEALTH_LAB_PHOTOS,
  KARURA_PHOTOS,
  MASTHEAD_PHOTOS,
  MOMBASA_BUILD_DAY_PHOTOS,
  PUBLIC_STATIC_PHOTOS,
  RETIRED_PHOTOS,
  SAME_PHOTO_GROUPS,
  staticPhotoPath,
} from "@/components/karibu/photos"
import {
  filterAlbumPhotos,
  isPublicStaticPhoto,
  loadPublicPhotos,
  resolvePublicPhotos,
  visiblePhotos,
  type PublicPhotos,
} from "../hidden-photos"

const SRC = join(process.cwd(), "src")

/** Every path a resolved PublicPhotos would put on a page. */
function shown(photos: PublicPhotos): string[] {
  return [
    ...photos.flag,
    ...photos.healthLab.map((p) => p.src),
    ...photos.karura.map((p) => p.src),
    ...photos.eventAlbums.flatMap((album) => album.photos.map((p) => p.src)),
    ...photos.mombasaBuildDay.map((p) => p.src),
    ...Object.values(photos.masthead),
    photos.firstMeetup,
  ].filter((src): src is string => src !== null)
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const { name } = entry
    const full = join(dir, name)
    if (entry.isDirectory()) {
      return name === "__tests__" || name === "generated" ? [] : sourceFiles(full)
    }
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })
}

const rel = (file: string) => relative(SRC, file).split(sep).join("/")

describe("resolvePublicPhotos", () => {
  it("shows every registry photo when nothing is hidden", () => {
    expect(new Set(shown(resolvePublicPhotos(new Set())))).toEqual(new Set(PUBLIC_STATIC_PHOTOS))
  })

  it.each(PUBLIC_STATIC_PHOTOS.map((src) => [src]))("leaves %s out of every slot once hidden", (src) => {
    // Every occurrence and every related frame goes, preserving the remaining order.
    const group = SAME_PHOTO_GROUPS.find((members) => members.includes(src)) ?? [src]
    const everything = shown(resolvePublicPhotos(new Set()))
    expect(shown(resolvePublicPhotos(new Set([src])))).toEqual(everything.filter((p) => !group.includes(p)))
  })

  it("shares the first Health Lab photo with the ribbon, including its takedown", () => {
    const cover = HEALTH_LAB_PHOTOS[0]
    expect(cover.src).toBe("/images/community/flag-i2.webp")
    expect(cover.alt).toContain("Health Lab")
    expect(FLAG_PHOTOS).toContain(cover.src)
    const photos = resolvePublicPhotos(new Set([cover.src]))
    expect(photos.healthLab).toEqual(HEALTH_LAB_PHOTOS.slice(1))
    expect(photos.flag).not.toContain(cover.src)
  })

  it.each([...RETIRED_PHOTOS])("honours a prior takedown of %s", async (old, current) => {
    expect(isPublicStaticPhoto(old)).toBe(false)
    expect(isPublicStaticPhoto(current)).toBe(true)
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([{ src: old }] as never)
    expect(shown(await loadPublicPhotos())).not.toContain(current)
  })

  it("blanks the masthead and first-meetup slots rather than swapping in another photo", () => {
    const photos = resolvePublicPhotos(new Set([MASTHEAD_PHOTOS.about, FIRST_MEETUP_PHOTO]))
    expect(photos.masthead.about).toBeNull()
    expect(photos.firstMeetup).toBeNull()
    expect(photos.masthead.blog).toBe(MASTHEAD_PHOTOS.blog)
  })

  it.each([
    ["healthLab", HEALTH_LAB_PHOTOS, 16],
    ["karura", KARURA_PHOTOS, 10],
  ] as const)("keeps all %s photos individually registered with alt text", (key, album, size) => {
    const paths = album.map((photo) => photo.src)
    expect(new Set(paths).size).toBe(size)
    const shared = paths.filter((src) => FLAG_PHOTOS.includes(src))
    expect(shared).toEqual(key === "healthLab" ? [HEALTH_LAB_PHOTOS[0].src] : [])
    for (const photo of album) {
      expect(isPublicStaticPhoto(photo.src)).toBe(true)
      expect(photo.alt.trim()).not.toBe("")
      expect(statSync(join(process.cwd(), "public", photo.src)).size).toBeLessThan(250_000)
    }
    expect(resolvePublicPhotos(new Set(paths))[key]).toEqual([])
  })

  it("filters the walk independently of the Health Lab", () => {
    const hidden = new Set([KARURA_PHOTOS[0].src, HEALTH_LAB_PHOTOS[1].src])
    const photos = resolvePublicPhotos(hidden)
    expect(photos.karura).toEqual(KARURA_PHOTOS.slice(1))
    expect(photos.healthLab).toEqual(HEALTH_LAB_PHOTOS.filter((_, index) => index !== 1))
    expect(new Set([...photos.karura, ...photos.healthLab].map((p) => p.src)).size).toBe(24)
  })

  it("keeps the dated albums separate and excludes unconfirmed Kisumu photos", () => {
    expect(EVENT_ALBUMS.map((album) => album.photos.length)).toEqual([3, 3, 7, 5, 13, 6])
    expect(MOMBASA_BUILD_DAY_PHOTOS).toHaveLength(6)
    const photos = [...EVENT_ALBUMS.flatMap((album) => album.photos), ...MOMBASA_BUILD_DAY_PHOTOS]
    expect(new Set(photos.map((p) => p.src)).size).toBe(43)
    for (const photo of photos) {
      expect(photo.src).not.toMatch(/2026-05-23|unconfirmed/)
      expect(photo.alt.trim()).not.toBe("")
      expect(statSync(join(process.cwd(), "public", photo.src)).size).toBeLessThan(250_000)
    }
  })

  it("shows only the selected frame from each cleared burst", () => {
    const visible = resolvePublicPhotos(new Set())
    const burst = (date: string, from: number) =>
      visible.eventAlbums.find((album) => album.date === date)!.photos
        .map(({ src }) => src.split("/").at(-1)!)
        .filter((file) => parseInt(file, 10) >= from)
    expect(burst("2026-09-19", 13)).toEqual(["17.webp"])
    expect(burst("2026-10-24", 6)).toEqual(["07.webp"])
  })

  it("can hide the whole ribbon", () => {
    expect(resolvePublicPhotos(new Set(FLAG_PHOTOS)).flag).toEqual([])
  })
})

describe("visiblePhotos", () => {
  it("drops hidden entries and keeps order", () => {
    expect(visiblePhotos(["a", "b", "c"], new Set(["b"]))).toEqual(["a", "c"])
  })
})

describe("isPublicStaticPhoto", () => {
  it("accepts registry paths only", () => {
    expect(isPublicStaticPhoto(FLAG_PHOTOS[0])).toBe(true)
    expect(isPublicStaticPhoto("/images/community/nope.webp")).toBe(false)
    expect(isPublicStaticPhoto("/images/logo.png")).toBe(false)
  })
})

describe("loadPublicPhotos", () => {
  it("filters by what the hidden_photos table holds", async () => {
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([{ src: FLAG_PHOTOS[1] }] as never)
    const photos = await loadPublicPhotos()
    expect(photos.flag).not.toContain(FLAG_PHOTOS[1])
    expect(photos.flag).toHaveLength(FLAG_PHOTOS.length - 1)
  })

  it("drops the cover and any later hidden photos while preserving the visible order", async () => {
    const paths = [HEALTH_LAB_PHOTOS[0].src, HEALTH_LAB_PHOTOS.at(-1)!.src]
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce(paths.map((src) => ({ src })) as never)
    expect((await loadPublicPhotos()).healthLab).toEqual(HEALTH_LAB_PHOTOS.slice(1, -1))
  })

  it("fails closed: a read error leaves every slot empty or null, and the page still renders", async () => {
    vi.mocked(prisma.hiddenPhoto.findMany).mockRejectedValueOnce(new Error("db down"))
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const photos = await loadPublicPhotos()
    expect(photos).toEqual({
      flag: [],
      healthLab: [],
      karura: [],
      eventAlbums: [],
      mombasaBuildDay: [],
      masthead: { about: null, blog: null, faq: null, join: null },
      firstMeetup: null,
    })
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})

describe("album references to static photos", () => {
  const upload = { storageKey: "event/photo", url: "", thumbnailUrl: null }
  const legacy = { storageKey: null, url: FIRST_MEETUP_PHOTO, thumbnailUrl: null }
  const thumb = { ...legacy, url: "https://media.claudekenya.org/a.jpg", thumbnailUrl: "https://www.claudekenya.org" + FIRST_MEETUP_PHOTO + "?v=2" }
  it.each([
    "/images//events/2026-09-19-fable-build-day/02.webp",
    "//images/events/2026-09-19-fable-build-day/02.webp",
    "https://www.claudekenya.org//images/events/2026-09-19-fable-build-day/02.webp?v=2",
    "https://www.claudekenya.org/images//events/2026-09-19-fable-build-day/02.webp",
    "/images/%2F%5Cevents/2026-09-19-fable-build-day/02.webp",
  ])("compares a legacy path with repeated slashes against its group in %s", async (url) => {
    const path = "/images/events/2026-09-19-fable-build-day/02.webp"
    expect(staticPhotoPath(url)).toBe(path)
    const rows = [{ ...legacy, url }, { ...thumb, thumbnailUrl: url }, upload]
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([])
    expect(await filterAlbumPhotos(rows)).toEqual([{ ...legacy, url: path }, { ...thumb, thumbnailUrl: path }, upload])
    const other = path.replace("/02.webp", "/03.webp")
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([{ src: other }] as never)
    expect(await filterAlbumPhotos(rows)).toEqual([upload])
  })

  it("maps both Mombasa renditions to the surviving file and keeps the event alt text", async () => {
    const url = "/images/community/mombasa-2.webp"
    const current = "/images/community/crowd-nairobi.webp"
    const alt = "Attendees at the Mombasa AI & Career Talk"
    const row = { ...legacy, url, thumbnailUrl: "https://www.claudekenya.org/" + url + "?v=1", alt }
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([])
    expect(await filterAlbumPhotos([row])).toEqual([{ ...row, url: current, thumbnailUrl: current }])
    for (const src of [url, current]) {
      vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([{ src }] as never)
      expect(await filterAlbumPhotos([row, { ...row, url: current }])).toEqual([])
    }
  })

  it.each(SAME_PHOTO_GROUPS.flat())("hides all frames related to %s on every public read", async (src) => {
    const group = SAME_PHOTO_GROUPS.find((members) => members.includes(src))!
    const rows = group.flatMap((path) => [{ ...legacy, url: path }, { ...thumb, thumbnailUrl: path }])
    const find = vi.mocked(prisma.hiddenPhoto.findMany)
    for (let i = 0; i < 2; i++) find.mockResolvedValueOnce([{ src }] as never)
    const photos = shown(await loadPublicPhotos())
    for (const path of group) expect(photos).not.toContain(path)
    expect(await filterAlbumPhotos([...rows, upload])).toEqual([upload])
  })

  it("hides both renditions if either references a hidden registry entry", async () => {
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([{ src: FIRST_MEETUP_PHOTO }] as never)
    expect(await filterAlbumPhotos([legacy, thumb, upload])).toEqual([upload])
  })
  it("refuses an unregistered local photo even if the hidden list is empty", async () => {
    const unknown = "/images/community/unregistered.webp"
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([])
    expect(await filterAlbumPhotos([{ ...legacy, url: unknown }, { ...legacy, thumbnailUrl: unknown }, upload])).toEqual([upload])
  })
  it("preserves a visible photo and fails closed on a failed read", async () => {
    vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("offline"))
    expect(await filterAlbumPhotos([legacy, upload])).toEqual([legacy, upload])
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined)
    expect(await filterAlbumPhotos([legacy, thumb, upload])).toEqual([upload])
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})

describe("static photo wiring", () => {
  // Read each source once for all wiring checks, including on slower filesystems.
  const files = sourceFiles(SRC).map((file) => ({ path: rel(file), source: readFileSync(file, "utf8") }))

  it("registers every file in the protected public folders", () => {
    const paths = ["community", "events"].flatMap((folder) => {
      const root = join(process.cwd(), "public", "images", folder)
      return readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((name) => statSync(join(root, name)).isFile())
        .map((name) => "/images/" + folder + "/" + name.split(sep).join("/"))
    })
    expect(new Set(paths)).toEqual(new Set(PUBLIC_STATIC_PHOTOS))
  })

  it("keeps every protected image path inside the registry", () => {
    const offenders = files
      .filter(({ path }) => path !== "components/karibu/photos.ts")
      .filter(({ source }) => /images\/(community|events)\//.test(source))
      .map(({ path }) => path)
    expect(offenders).toEqual([])
  })

  it("lets no public component read the photo lists directly, only through loadPublicPhotos", () => {
    const direct = /\b(FLAG_PHOTOS|MASTHEAD_PHOTOS|FIRST_MEETUP_PHOTO|HEALTH_LAB_PHOTOS|KARURA_PHOTOS|EVENT_ALBUMS|MOMBASA_BUILD_DAY_PHOTOS|SAME_PHOTO_GROUPS|RETIRED_PHOTOS|PUBLIC_STATIC_PHOTOS)\b/
    const offenders = files
      .filter(({ path }) => !["components/karibu/photos.ts", "lib/hidden-photos.ts", "app/admin/photos/hidden/page.tsx"].includes(path))
      .filter(({ source }) => direct.test(source))
      .map(({ path }) => path)
    expect(offenders).toEqual([])
  })

  it.each([
    "app/page.tsx",
    "app/reports/page.tsx",
    "app/impact-lab/[cohort]/page.tsx",
    "app/about/page.tsx",
    "app/events/page.tsx",
    "app/events/[slug]/page.tsx",
    "app/season/[slug]/page.tsx",
    "app/blog/page.tsx",
    "app/faq/page.tsx",
    "app/join/page.tsx",
  ])("%s loads its photos through loadPublicPhotos()", (page) => {
    expect(files.find(({ path }) => path === page)?.source).toMatch(/\bloadPublicPhotos\(\)/)
  })
})
