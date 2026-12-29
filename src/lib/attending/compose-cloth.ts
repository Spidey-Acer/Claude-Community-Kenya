import { setType, typeset } from "./cloth-type"
import { stripJpegApp1 } from "./jpeg"
import { WORDMARK, type PhotoTransform } from "./card-layout"
import type { CardFonts } from "./compose-card"
import type { CardLine } from "./card-lines"
import { CLOTH_MIXES, ink, ivory, type ClothDesign } from "./cloth-colours"
import { CLOTH_HEIGHTS, clothLayout, fitName, type Box, type ClothSize } from "./cloth-layout"
import { defaultTransform, drawCloth, drawKanga, type Art } from "./cloth-art"
import { QR_MODULE, QR_ROWS, QR_SIZE } from "./card-qr"

const TITLE = "Claude Impact Lab: Season Finale"
const DATE = "31 December 2026"
const TIME = "Thursday, 5 PM till 8 AM"
const PLACE = "Hackhouse Africa, Nairobi"
const HEADING = `I’m attending   ·   ${TITLE}`
const SIGNATURE = `Doors 4 PM   ·   ${WORDMARK}`

type Ctx = CanvasRenderingContext2D
export interface ClothCard {
  design: ClothDesign
  size: ClothSize
  name: string
  line: CardLine
  mix?: 0 | 1 | 2 | 3
  shuffle?: number
  transform?: PhotoTransform
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(s => Array.from(s)[0]).join("")
}

export async function loadClothFonts(fonts: CardFonts, card: ClothCard) {
  // A phone without Arial or Times refuses the fallback faces; the real ones still load.
  await Promise.allSettled([
    document.fonts.load(`750 120px ${fonts.display}`, card.name + initials(card.name) + DATE),
    document.fonts.load(`600 64px ${fonts.display}`, card.line),
    document.fonts.load(`600 44px ${fonts.body}`, [HEADING, TIME, PLACE, SIGNATURE].join(" ")),
  ])
  await document.fonts.ready
}

function band(ctx: Ctx, box: Box, pair: { text: string; background: string }) {
  ctx.fillStyle = pair.background
  ctx.fillRect(box.x, box.y, box.width, box.height)
  ctx.fillStyle = pair.text
}

function qr(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = ivory
  ctx.fillRect(x, y, QR_SIZE, QR_SIZE)
  ctx.fillStyle = ink
  QR_ROWS.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      if (row[j] === "1") ctx.fillRect(x + (j + 4) * QR_MODULE, y + (i + 4) * QR_MODULE, QR_MODULE, QR_MODULE)
    }
  })
}

function footer(ctx: Ctx, fonts: CardFonts, art: Art, globe: ImageBitmap) {
  const { layout, mix } = art
  const box = layout.footer
  const { x, width, cy } = layout.details
  band(ctx, box, mix.pairs.field)
  const mark = layout.globe
  ctx.drawImage(globe, mark.x, mark.y, mark.size, mark.size)
  const row = (offset: number, height: number) => ({ x: x - width / 2, y: cy + offset - height / 2, width, height })
  typeset(ctx, fonts.display, 750, 66, DATE, row(-66, 68))
  typeset(ctx, fonts.body, 600, 42, TIME, row(6, 56))
  typeset(ctx, fonts.body, 600, 44, PLACE, row(71, 54))
  typeset(ctx, fonts.body, 600, 35, SIGNATURE, layout.signature, 0.6)
  qr(ctx, layout.qr.x, layout.qr.y)
}

/** Preview on a fresh 1080-wide context after loadClothFonts. Pass the complete official PNG bitmap. */
export function drawClothCard(ctx: Ctx, card: ClothCard, fonts: CardFonts, globe: ImageBitmap, photo: ImageBitmap | null) {
  const { design, size, name, line, shuffle = 0 } = card
  const kanga = design === "kanga"
  const mix = CLOTH_MIXES[design][card.mix ?? 0]
  const { pairs } = mix
  ctx.save()
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.imageSmoothingQuality = "high"
  setType(ctx, fonts.display, 750, 100)
  const width = kanga ? 908 : 1006
  const fit = fitName(name, width, size === "square" ? 144 : 178, s => ctx.measureText(s).width / 100)
  const layout = clothLayout(design, size, fit.lines.length)
  const art = { name, shuffle, mix, layout, photo, transform: card.transform ?? defaultTransform(photo) }
  const { name: plate, event, saying, tray } = layout
  if (kanga) {
    drawKanga(ctx, art)
    if (!photo) {
      ctx.fillStyle = pairs.initials.text
      const side = tray.width * 0.21
      typeset(ctx, fonts.display, 750, Math.floor(tray.width / 7), initials(name), {
        x: 540 - side / 2, y: tray.y + (tray.height - side) / 2, width: side, height: side,
      })
    }
  } else {
    drawCloth(ctx, art)
  }
  band(ctx, plate, pairs.name)
  if (!kanga) {
    ctx.fillStyle = pairs.name.background === ink ? ivory : ink
    ctx.fillRect(0, plate.y, 1080, 5)
    ctx.fillStyle = pairs.name.text
  }
  const rule = kanga ? 0 : 5
  typeset(ctx, fonts.display, 750, fit.px, fit.lines, {
    x: 540 - width / 2, width, y: plate.y + 19 + rule, height: plate.height - 38 - rule,
  })
  band(ctx, saying, pairs.saying)
  const inset = kanga ? 10 : 36
  const message = { ...saying, x: saying.x + inset, width: saying.width - inset * 2 }
  typeset(ctx, fonts.display, 600, 70, line, message, line.length > 28 ? 0 : 0.8)
  band(ctx, event, pairs.event)
  typeset(ctx, fonts.body, 600, kanga ? 38 : 42, HEADING, { ...event, x: 540 - width / 2, width })
  if (kanga && pairs.event.background === pairs.field.background) {
    ctx.fillStyle = pairs.field.text
    ctx.fillRect(event.x + 24, event.y + event.height - 3, event.width - 48, 3)
  }
  footer(ctx, fonts, art, globe)
  ctx.restore()
}

/** The JPEG path is local to the finale. The existing flow still exports PNGs. */
export async function renderCardBlob(card: ClothCard, fonts: CardFonts, globe: ImageBitmap, photo: ImageBitmap | null) {
  await loadClothFonts(fonts, card)
  const canvas = document.createElement("canvas")
  canvas.width = 1080
  canvas.height = CLOTH_HEIGHTS[card.size]
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Canvas unavailable")
  drawClothCard(ctx, card, fonts, globe, photo)
  for (let q = 92; q >= 40; q -= 4) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", q / 100))
    if (!blob || blob.type !== "image/jpeg") throw new Error("JPEG export unavailable")
    const data = new Uint8Array(await blob.arrayBuffer())
    const clean = stripJpegApp1(data)
    if (clean.length <= 1_400_000) {
      return clean === data ? blob : new Blob([new Uint8Array(clean)], { type: "image/jpeg" })
    }
  }
  throw new Error("Card exceeds export size")
}
