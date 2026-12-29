import { ink, clay, ivory, type ClothMix } from "./cloth-colours"
import { drawTile, weave } from "./card-patterns"
import { kangaPlan, nameClothPlan, type Tile } from "./cloth-plan"
import { BORDER, SEAM, photoCrop, type Box, type ClothLayout } from "./cloth-layout"
import type { PhotoTransform } from "./card-layout"

type Ctx = CanvasRenderingContext2D

function tiles(ctx: Ctx, mix: ClothMix, box: Box, cols: number, rows: number, plan: Tile[]) {
  const x = (i: number) => box.x + Math.round(i * box.width / cols)
  const y = (i: number) => box.y + Math.round(i * box.height / rows)
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = { x: x(col), y: y(row), width: x(col + 1) - x(col), height: y(row + 1) - y(row) }
      drawTile(ctx, cell, plan[(row * cols + col) % plan.length], mix.dyes)
    }
  }
}

function drawPhoto(ctx: Ctx, photo: ImageBitmap, box: Box, transform: PhotoTransform) {
  const source = photoCrop(photo.width, photo.height, box, transform)
  ctx.drawImage(photo, source.x, source.y, source.width, source.height, box.x, box.y, box.width, box.height)
}

export interface Art {
  name: string
  shuffle: number
  mix: ClothMix
  layout: ClothLayout
  photo: ImageBitmap | null
  transform: PhotoTransform
}

export function drawCloth(ctx: Ctx, art: Art) {
  const { name, shuffle, mix, layout, photo, transform } = art
  const { photo: box, columns, tileRows, top, end } = layout
  const cols = photo ? columns : Math.round(columns * 1080 / box.x)
  const plan = nameClothPlan(name, shuffle, cols * tileRows)
  tiles(ctx, mix, { ...box, x: 0, width: photo ? box.x - SEAM : 1080 }, cols, tileRows, plan)
  if (photo) {
    drawPhoto(ctx, photo, box, transform)
    ctx.fillStyle = mix.pairs.name.background === ink ? clay : ivory
    ctx.fillRect(box.x - SEAM, box.y, SEAM, box.height)
  }
  ctx.fillStyle = mix.pairs.event.background === ink ? clay : ink
  ctx.fillRect(0, box.y - SEAM, 1080, SEAM)
  if (top) {
    tiles(ctx, mix, { x: 0, y: 0, width: 1080, height: top }, 8, 2, plan)
    tiles(ctx, mix, { x: 0, y: end, width: 1080, height: top }, 8, 2, plan.slice().reverse())
  }
}

function ornament(ctx: Ctx, variant: number, mix: ClothMix) {
  const light = mix.pairs.field.background === ivory ? clay : ivory
  ctx.fillStyle = ink
  if (variant === 0) {
    ctx.fill(new Path2D("M0 -62L32 0L0 62L-32 0ZM0 -116L11 -94L0 -72L-11 -94ZM0 116L11 94L0 72L-11 94Z"))
    ctx.fillStyle = light
    ctx.fill(new Path2D("M0 -34L17 0L0 34L-17 0Z"))
  } else if (variant === 1) {
    for (const y of [-70, 0, 70]) {
      ctx.fillStyle = ink
      ctx.beginPath()
      ctx.arc(0, y, y ? 16 : 36, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.arc(0, y, y ? 6 : 19, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (variant === 2) {
    for (const y of [-60, 0, 60]) {
      ctx.fillStyle = y ? ink : light
      ctx.fill(new Path2D(`M-38 ${y - 28}l38 32 38 -32v24l-38 32 -38 -32Z`))
    }
  } else {
    ctx.strokeStyle = ink
    ctx.lineWidth = 10
    ctx.stroke(new Path2D("M0 -90V90M-32 -42L0 -10L32 -42M-32 42L0 10L32 42"))
    for (const y of [-90, 90]) {
      ctx.beginPath()
      ctx.arc(0, y, 14, 0, Math.PI * 2)
      ctx.fillStyle = light
      ctx.fill()
      ctx.stroke()
    }
  }
}

export function drawKanga(ctx: Ctx, art: Art) {
  const { name, shuffle, mix, layout, photo, transform } = art
  const { height, top, end, tray } = layout
  const plan = kangaPlan(name, shuffle)
  const a = { motif: plan.motif, turn: plan.turn, order: (plan.ground + 2) % 3 }
  const b = { motif: plan.companion, turn: (plan.turn + 1) % 4, order: (plan.ground + 2) % 3 + 3 }
  const repeat = Array.from({ length: plan.rhythm }, (_, i) => i ? a : b)
  const corner = { ...(plan.corner ? a : b), order: (plan.ground + plan.corner) % 3 }
  const side = BORDER
  const span = 1080 - 2 * side
  const hem = top || side
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, 1080, height)
  ctx.fillStyle = mix.pairs.field.background
  ctx.fillRect(side + 4, hem + 4, span - 8, end - hem - 4)
  for (const x of [0, 1080 - side]) {
    const h = height - 2 * side
    tiles(ctx, mix, { x, y: side, width: side, height: h }, 1, Math.round(h / 72), repeat)
    for (const y of [0, height - side]) {
      drawTile(ctx, { x, y, width: side, height: side }, corner, mix.dyes)
    }
  }
  for (const y of [0, height - hem]) {
    tiles(ctx, mix, { x: side, y, width: span, height: hem }, top ? 10 : 14, top ? 3 : 1, repeat)
  }
  const room = tray.x - side - 4
  if (room >= 68) {
    for (const x of [side + 4 + room / 2, 1080 - side - 4 - room / 2]) {
      ctx.save()
      const scale = Math.min(1, room / 145, (layout.name.y - hem - 36) / 232)
      ctx.translate(x, (Math.max(hem, tray.y) + layout.name.y) / 2)
      ctx.scale(scale, scale)
      ornament(ctx, plan.ornament, mix)
      ctx.restore()
    }
  }
  weave(ctx, tray, plan, !photo)
  if (photo) {
    const r = layout.aperture.width / 2
    const cy = tray.y + tray.height / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(540, cy, r, 0, Math.PI * 2)
    ctx.clip()
    drawPhoto(ctx, photo, layout.aperture, transform)
    ctx.restore()
  }
}

// For very wide photos, exclude flat side padding when choosing the initial focus.
export function defaultTransform(photo: ImageBitmap | null): PhotoTransform {
  const initial = { zoom: 1, panX: 0, panY: -0.4 }
  if (!photo || photo.width < photo.height * 1.7) return initial
  const canvas = document.createElement("canvas")
  canvas.width = 96
  canvas.height = 32
  const ctx = canvas.getContext("2d")
  if (!ctx) return initial
  ctx.drawImage(photo, 0, 0, 96, 32)
  const pixels = ctx.getImageData(0, 0, 96, 32).data
  let moment = 0
  let weight = 0
  for (let x = 0; x < 96; x++) {
    for (let y = 1; y < 32; y++) {
      const offset = (y * 96 + x) * 4
      const delta = Math.abs(pixels[offset + 1] - pixels[offset + 1 - 384])
      moment += (x + 0.5) * delta
      weight += delta
    }
  }
  const focus = weight ? moment / weight / 96 : 0.5
  const panX = (2 * focus - 1) / (1 - photo.height / photo.width / initial.zoom)
  return { ...initial, panX: Math.max(-1, Math.min(1, panX)) }
}
