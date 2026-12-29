import { QR_SIZE } from "./card-qr"
import type { PhotoTransform } from "./card-layout"
import type { ClothDesign } from "./cloth-colours"

export const CLOTH_HEIGHTS = { portrait: 1350, square: 1080, story: 1920 } as const
export type ClothSize = keyof typeof CLOTH_HEIGHTS
export interface Box { x: number; y: number; width: number; height: number }

export const BORDER = 64
export const SEAM = 6

// Build from the bottom up. The event details have the same space for either name length.
export function clothLayout(design: ClothDesign, size: ClothSize, rows: number) {
  const height = CLOTH_HEIGHTS[size]
  const square = size === "square"
  const story = size === "story"
  const kanga = design === "kanga"
  const edge = kanga ? BORDER + 4 : 0
  const top = story ? 270 : 0
  const end = story ? 1650 : height - edge
  const footer = (kanga ? 292 : 326) + (square ? 0 : 12)
  const heading = kanga ? (square ? 68 : 80) : 116
  const saying = square ? 98 : 114
  const name = rows === 1 ? (square ? 158 : 194) : (square ? 234 : 268)
  const band = (y: number, h: number): Box => ({ x: edge, y, width: 1080 - 2 * edge, height: h })
  const base = end - footer
  const lineY = base - saying - (kanga ? heading : 0)
  const nameY = lineY - name
  const trayY = story ? 228 : 12
  // Keep the plate below the chin even on a tightly cropped headshot.
  const diameter = Math.round((nameY - trayY) / 0.845)
  const radius = diameter * 0.396
  const aperture = { x: 540 - radius, y: trayY + diameter / 2 - radius, width: radius * 2, height: radius * 2 }
  const photoY = top + heading + SEAM
  const photoHeight = nameY - photoY
  const tileRows = square ? 2 : 4
  const columns = rows === 1 ? (square ? 4 : 3) : (square ? 5 : 4)
  const split = 1080 - Math.round(photoHeight * (square ? 1.045 : 1))
  const cy = base + (square ? 120 : 126)
  const globeSize = kanga ? 130 : 164
  const margin = kanga ? edge + 4 : 36
  const qrX = 1080 - margin - QR_SIZE
  const globeEnd = margin + globeSize
  return {
    height, top, end, aperture,
    // Even coordinates keep six-pixel QR modules sharp after a 2:1 reduction.
    qr: { x: qrX, y: 2 * Math.round((cy - QR_SIZE / 2) / 2) },
    globe: { x: margin, y: cy - globeSize / 2, size: globeSize },
    details: { x: (globeEnd + qrX) / 2, width: qrX - globeEnd - (kanga ? 18 : 44), cy },
    signature: band(2 * cy - base - (kanga ? 5 : 0), 46),
    event: band(kanga ? base - heading : top, heading),
    name: band(nameY, name),
    saying: band(lineY, saying),
    footer: band(base, footer),
    tray: { x: (1080 - diameter) / 2, y: trayY, width: diameter, height: diameter },
    photo: { x: split, y: photoY, width: 1080 - split, height: photoHeight },
    columns, tileRows,
  }
}

export type ClothLayout = ReturnType<typeof clothLayout>

export function photoCrop(w: number, h: number, frame: Box, transform: PhotoTransform) {
  const scale = Math.min(w / frame.width, h / frame.height) / Math.min(4, Math.max(1, transform.zoom))
  const width = frame.width * scale
  const height = frame.height * scale
  const offset = (room: number, pan: number) => room * Math.max(0, Math.min(1, (pan + 1) / 2))
  return { x: offset(w - width, transform.panX), y: offset(h - height, transform.panY), width, height }
}

// Preserve whole words. A single uninterrupted name can go below 76px.
// Only split inside a word when even the absolute 34px minimum cannot fit it.
export function fitName(name: string, width: number, max: number, measure: (s: string) => number) {
  const words = name.trim().split(/\s+/)
  const full = words.join(" ")
  const single = Math.floor(width / measure(full))
  if (single >= 110 || (words.length === 1 && single >= 34)) {
    return { lines: [full], px: Math.min(single, max) }
  }
  const chars = Array.from(full)
  const spaces = chars.flatMap((ch, i) => ch === " " ? [i] : [])
  let widest = Infinity
  let lines = [full]
  function consider(at: number) {
    const candidate = [chars.slice(0, at).join("").trim(), chars.slice(at).join("").trim()]
    const span = Math.max(...candidate.map(measure))
    if (span < widest) {
      widest = span
      lines = candidate
    }
  }
  spaces.forEach(consider)
  if (widest * 34 > width) {
    for (let at = 1; at < chars.length; at++) consider(at)
  }
  return { lines, px: Math.min(Math.floor(width / widest), 120) }
}
