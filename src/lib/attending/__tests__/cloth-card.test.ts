/**
 * The two Finale cards as the page draws them, on a recording canvas: every
 * name, line, size and photo case, and the JPEG that is downloaded. Looks are checked in pictures.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { CARD_LINES } from "../card-lines"
import { CLOTH_DESIGNS } from "../cloth-designs"
import { CLOTH_MIXES } from "../cloth-colours"
import { CLOTH_HEIGHTS, type ClothSize } from "../cloth-layout"
import { renderCardBlob, type ClothCard } from "../compose-cloth"

interface Drawn {
  rects: { x: number; y: number; w: number; h: number; fill: unknown }[]
  text: string[]
  images: unknown[]
}
const empty = (): Drawn => ({ rects: [], text: [], images: [] })

function canvasContext(drawn: Drawn) {
  const state: Record<string, unknown> = { font: "10px x", fillStyle: "" }
  const px = () => Number(/(\d+)px/.exec(String(state.font))?.[1] ?? 10)
  return new Proxy(state, {
    get(target, key: string) {
      if (key === "fillRect") return (x: number, y: number, w: number, h: number) => drawn.rects.push({ x, y, w, h, fill: target.fillStyle })
      if (key === "fillText") return (value: string) => drawn.text.push(value)
      if (key === "drawImage") return (image: unknown) => drawn.images.push(image)
      if (key === "getImageData") return () => ({ data: new Uint8ClampedArray(96 * 32 * 4) })
      if (key === "measureText")
        return (value: string) => {
          const width = value.length * px() * 0.55
          return { width, actualBoundingBoxAscent: px() * 0.75, actualBoundingBoxDescent: px() * 0.2, actualBoundingBoxLeft: width / 2, actualBoundingBoxRight: width / 2 }
        }
      return key in target ? target[key] : () => undefined
    },
    set(target, key: string, value) {
      target[key] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

const createElement = vi.fn(() => ({ getContext: () => canvasContext(empty()) }) as unknown)
beforeAll(() => {
  vi.stubGlobal("Path2D", class {})
  vi.stubGlobal("document", { createElement, fonts: { load: async () => [], ready: Promise.resolve() } })
})
afterAll(() => vi.unstubAllGlobals())

const fonts = { display: "serif", body: "sans-serif" }
const globe = { width: 200, height: 200 } as ImageBitmap
const PHOTOS = { none: null, dark: { width: 900, height: 1200 }, bright: { width: 1200, height: 1200 }, wide: { width: 3000, height: 900 } }
const NAMES = ["Wanjiru Achieng Naliaka Mutua", "Bo", "Wanjiruachiengnaliakamutuakipchumbaotieno Mwangi"]
const SIZES: ClothSize[] = ["portrait", "story", "square"]

function draw(design: (typeof CLOTH_DESIGNS)[number], card: Omit<ClothCard, "design">, photo: ImageBitmap | null) {
  const drawn = empty()
  design.draw(canvasContext(drawn), { ...card, design: design.id }, fonts, globe, photo)
  return drawn
}

it("offers Kanga first, then Name cloth, each with all nine lines", () => {
  expect(CLOTH_DESIGNS.map((d) => d.name)).toEqual(["Kanga", "Name cloth"])
  for (const design of CLOTH_DESIGNS) expect(design.lines).toEqual(Object.values(CARD_LINES).flat())
})

describe.each(CLOTH_DESIGNS)("$name card", (design) => {
  it.each(SIZES)("draws every name and photo case at %s", (size) => {
    for (const name of NAMES) {
      for (const [kind, value] of Object.entries(PHOTOS)) {
        const photo = value as ImageBitmap | null
        const drawn = draw(design, { size, name, line: "Niko ndakas" }, photo)
        expect(drawn.text.join("").replace(/\s/g, ""), `${name} ${kind}`).toContain(name.replace(/\s/g, ""))
        expect(drawn.images).toContain(globe)
        expect(drawn.images.includes(photo)).toBe(photo !== null)
        for (const r of drawn.rects) expect(r.y + r.h).toBeLessThanOrEqual(CLOTH_HEIGHTS[size])
      }
    }
  })
  it.each(Object.entries(CARD_LINES))("prints a %s line in each of the four colours", (_, lines) => {
    CLOTH_MIXES[design.id].forEach((__, mix) => {
      const drawn = draw(design, { size: "portrait", name: "Bo", line: lines[0], mix: mix as 0, shuffle: 3 }, null)
      expect(drawn.text).toContain(lines[0])
    })
  })
  it.each(SIZES)("gives the date, the time and the place their own line at %s", (size) => {
    const drawn = draw(design, { size, name: "Bo", line: "Niko ndakas" }, null)
    for (const line of ["31 December 2026", "Thursday, 5 PM till 8 AM", "Hackhouse Africa, Nairobi"]) expect(drawn.text).toContain(line)
  })
})

describe("the download", () => {
  const card: ClothCard = { design: "kanga", size: "story", name: "Bo", line: "Niko ndakas" }
  const jpeg = (size: number) => {
    const bytes = new Uint8Array(size)
    bytes.set([255, 216, 255, 225, 0, 4, 1, 2, 255, 218, 0, 2])
    bytes.set([255, 217], size - 2)
    return new Blob([bytes], { type: "image/jpeg" })
  }

  it("is a JPEG under 1.4 MB with its APP1 block removed", async () => {
    const sizes = [3_000_000, 2_000_000, 900_000]
    createElement.mockReturnValueOnce({
      getContext: () => canvasContext(empty()),
      toBlob: (done: (blob: Blob) => void) => done(jpeg(sizes.shift()!)),
    })
    const blob = await renderCardBlob(card, fonts, globe, null)
    expect(blob.type).toBe("image/jpeg")
    expect(blob.size).toBe(900_000 - 6)
  })
})
