/**
 * The two Finale cards as the page draws them, on a recording canvas: every
 * name, line, size and photo case, the QR code read back from the drawn
 * modules, and the JPEG that is downloaded. Looks are checked in pictures.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { CARD_LINES } from "../card-lines"
import { CLOTH_DESIGNS } from "../cloth-designs"
import { CLOTH_MIXES, ink } from "../cloth-colours"
import { CLOTH_HEIGHTS, clothLayout, type ClothSize } from "../cloth-layout"
import { QR_MODULE, QR_SIZE } from "../card-qr"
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

/** Reads a version 3, level M code with no damage: format, mask, zigzag, byte mode. */
function decodeQr(dark: boolean[][]): string {
  const at = (x: number, y: number) => (dark[y][x] ? 1 : 0)
  let format = 0
  const spots = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]
  spots.forEach(([x, y], i) => (format |= at(x, y) << i))
  const mask = ((format ^ 0x5412) >> 10) & 7
  const masked = [
    (r: number, c: number) => (r + c) % 2, (r: number) => r % 2, (_: number, c: number) => c % 3, (r: number, c: number) => (r + c) % 3,
    (r: number, c: number) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r: number, c: number) => ((r * c) % 2) + ((r * c) % 3),
    (r: number, c: number) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r: number, c: number) => (((r + c) % 2) + ((r * c) % 3)) % 2,
  ][mask]
  const reserved = (x: number, y: number) =>
    (x < 9 && y < 9) || (x >= 21 && y < 9) || (x < 9 && y >= 21) || x === 6 || y === 6 || (x >= 20 && x <= 24 && y >= 20 && y <= 24)
  const bits: number[] = []
  for (let right = 28; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < 29; step++) {
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? 28 - step : step
        if (!reserved(x, y)) bits.push(at(x, y) ^ (masked(y, x) === 0 ? 1 : 0))
      }
    }
  }
  const read = (from: number, length: number) => parseInt(bits.slice(from, from + length).join(""), 2)
  expect(read(0, 4)).toBe(4) // byte mode
  return String.fromCharCode(...Array.from({ length: read(4, 8) }, (_, i) => read(12 + i * 8, 8)))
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
  it.each(SIZES)("has a QR code at %s that reads as the event's public address", (size) => {
    const drawn = draw(design, { size, name: "Bo", line: "Niko ndakas" }, null)
    const panel = drawn.rects.findLastIndex((r) => r.w === QR_SIZE && r.h === QR_SIZE)
    const { x, y } = drawn.rects[panel]
    expect({ x, y }).toEqual(clothLayout(design.id, size, 1).qr)
    const dark = Array.from({ length: 29 }, () => Array<boolean>(29).fill(false))
    for (const r of drawn.rects.slice(panel + 1)) {
      if (r.w !== QR_MODULE || r.h !== QR_MODULE || r.fill !== ink) continue
      const col = (r.x - x) / QR_MODULE - 4
      const row = (r.y - y) / QR_MODULE - 4
      if (col >= 0 && col < 29 && row >= 0 && row < 29) dark[row][col] = true
    }
    expect(decodeQr(dark)).toBe("https://luma.com/claude-400p")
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
