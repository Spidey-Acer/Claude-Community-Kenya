// Hidden site photos must be gone from every public photo slot, and public
// pages may only get static photos through loadPublicPhotos().

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: { hiddenPhoto: { findMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import {
  FIRST_MEETUP_PHOTO,
  FLAG_PHOTOS,
  MASTHEAD_PHOTOS,
  PUBLIC_STATIC_PHOTOS,
} from "@/lib/gallery/static-photos"
import {
  isPublicStaticPhoto,
  loadPublicPhotos,
  resolvePublicPhotos,
  visiblePhotos,
  type PublicPhotos,
} from "../hidden-photos"

const SRC = join(process.cwd(), "src")

/** Every path a resolved PublicPhotos would put on a page. */
function shown(photos: PublicPhotos): string[] {
  return [...photos.flag, ...Object.values(photos.masthead), photos.firstMeetup].filter(
    (src): src is string => src !== null,
  )
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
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
    // A path can fill more than one slot (a masthead photo is also in the
    // ribbon): every occurrence goes, and nothing else does.
    const everything = shown(resolvePublicPhotos(new Set()))
    expect(shown(resolvePublicPhotos(new Set([src])))).toEqual(everything.filter((p) => p !== src))
  })

  it("blanks the masthead and first-meetup slots rather than swapping in another photo", () => {
    const photos = resolvePublicPhotos(new Set([MASTHEAD_PHOTOS.about, FIRST_MEETUP_PHOTO]))
    expect(photos.masthead.about).toBeNull()
    expect(photos.firstMeetup).toBeNull()
    expect(photos.masthead.blog).toBe(MASTHEAD_PHOTOS.blog)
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

  it("fails closed: a read error leaves every slot empty or null, and the page still renders", async () => {
    vi.mocked(prisma.hiddenPhoto.findMany).mockRejectedValueOnce(new Error("db down"))
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const photos = await loadPublicPhotos()
    expect(photos).toEqual({
      flag: [],
      masthead: { about: null, blog: null, faq: null, join: null },
      firstMeetup: null,
    })
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})

describe("static photo wiring", () => {
  const files = sourceFiles(SRC)

  it("keeps every /images/community/ path inside the registry", () => {
    const offenders = files
      .filter((file) => !["components/karibu/photos.ts", "lib/gallery/static-photos.ts"].includes(rel(file)))
      .filter((file) => readFileSync(file, "utf8").includes("images/community"))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it("lets no public component read the photo lists directly, only through loadPublicPhotos", () => {
    const direct = /\b(FLAG_PHOTOS|MASTHEAD_PHOTOS|FIRST_MEETUP_PHOTO)\b/
    const offenders = files
      .filter((file) => !["components/karibu/photos.ts", "lib/gallery/static-photos.ts", "lib/hidden-photos.ts"].includes(rel(file)))
      .filter((file) => direct.test(readFileSync(file, "utf8")))
      .map(rel)
    expect(offenders).toEqual([])
  })

  it.each(["app/page.tsx", "app/about/page.tsx", "app/blog/(list)/page.tsx", "app/faq/page.tsx", "app/join/page.tsx"])(
    "%s loads its photos through loadPublicPhotos()",
    (page) => {
      expect(readFileSync(join(SRC, page), "utf8")).toMatch(/\bloadPublicPhotos\(\)/)
    },
  )
})
