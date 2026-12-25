// sharp 0.35.3 has memory faults in its AVIF/HEIC and SVG readers, and members
// can reach it: those readers are off, and only this module may import sharp.

import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import sharp from "../sharp"

const pixel = { create: { width: 8, height: 8, channels: 3, background: "red" } } as const

describe("the shared sharp", () => {
  it("refuses to read AVIF", async () => {
    const avif = await sharp(pixel).avif().toBuffer()
    await expect(sharp(avif).png().toBuffer()).rejects.toThrow()
  })

  it("refuses to read SVG", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>')
    await expect(sharp(svg).png().toBuffer()).rejects.toThrow()
  })

  it.each(["jpeg", "png", "webp", "gif"] as const)("still reads %s", async (format) => {
    const bytes = await sharp(pixel).toFormat(format).toBuffer()
    await expect(sharp(bytes).resize(1).toBuffer()).resolves.toBeInstanceOf(Buffer)
  })

  it("is the only file in src that imports sharp", () => {
    const importers = readdirSync("src", { recursive: true, encoding: "utf8" })
      .map((f) => f.replaceAll("\\", "/"))
      .filter((f) => /\.tsx?$/.test(f) && !/__tests__|^generated\//.test(f))
      .filter((f) => /(from\s*|import\s*\(\s*|require\s*\(\s*|^import\s+)["']sharp["']/m.test(readFileSync(`src/${f}`, "utf8")))
    expect(importers).toEqual(["lib/images/sharp.ts"])
  })
})
