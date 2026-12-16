import { join } from "node:path"
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { PUBLIC_STATIC_PHOTOS, SAME_PHOTO_GROUPS } from "@/components/karibu/photos"

// A 64-bit difference hash compares each greyscale pixel with its right neighbour.
async function dHash(src: string, fit: "fill" | "cover"): Promise<boolean[]> {
  const pixels = await sharp(join(process.cwd(), "public", src))
    .resize(9, 8, { fit }).greyscale().removeAlpha().raw().toBuffer()
  expect(pixels.length).toBe(72)
  return Array.from({ length: 64 }, (_, index) => {
    const left = index + Math.floor(index / 8)
    return pixels[left] < pixels[left + 1]
  })
}

function distance(a: boolean[], b: boolean[]): number {
  return a.reduce((count, bit, i) => count + Number(bit !== b[i]), 0)
}

describe("static photo similarity", () => {
  it("uses disjoint groups of registered photos", () => {
    const members = SAME_PHOTO_GROUPS.flat()
    expect(new Set(members).size).toBe(members.length)
    for (const group of SAME_PHOTO_GROUPS) {
      expect(group.length).toBeGreaterThanOrEqual(2)
      for (const src of group) expect(PUBLIC_STATIC_PHOTOS).toContain(src)
    }
  })

  it("requires a shared takedown group for every pair within 10 dHash bits", async () => {
    const photos = await Promise.all(PUBLIC_STATIC_PHOTOS.map(async (src) => ({
      src,
      fill: await dHash(src, "fill"),
      cover: await dHash(src, "cover"),
    })))
    const undeclared = []
    for (const [index, a] of photos.entries()) {
      for (const b of photos.slice(index + 1)) {
        const fill = distance(a.fill, b.fill)
        const cover = distance(a.cover, b.cover)
        if (Math.min(fill, cover) > 10) continue
        if (!SAME_PHOTO_GROUPS.some((group) => group.includes(a.src) && group.includes(b.src))) {
          undeclared.push({ first: a.src, second: b.src, fill, cover })
        }
      }
    }
    expect(undeclared).toEqual([])
  }, 30_000) // Two Sharp decodes per file across the full registry on local and CI disks.
})
