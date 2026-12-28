import { ink, ivory, clay, oat, type Dyes } from "./cloth-colours"
import type { Box } from "./cloth-layout"
import type { KangaPlan, Tile } from "./cloth-plan"

type Ctx = CanvasRenderingContext2D
const circle = Math.PI * 2

function ring(ctx: Ctx, radius: number, width: number, colour: string) {
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, circle)
  ctx.strokeStyle = colour
  ctx.lineWidth = width
  ctx.stroke()
}

// A 48-unit repeat. Paths run past the clipping edge at matching phases.
export function drawTile(ctx: Ctx, box: Box, tile: Tile, dyes: Dyes) {
  const { motif, turn, order } = tile
  const bg = dyes[order % 3]
  const fg = dyes[(order + (order < 3 ? 1 : 2)) % 3]
  const third = dyes[(order + (order < 3 ? 2 : 1)) % 3]
  const accent = motif === 0 || motif === 4 ? third : fg
  ctx.save()
  ctx.fillStyle = bg
  ctx.fillRect(box.x, box.y, box.width, box.height)
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.width, box.height)
  ctx.clip()
  ctx.translate(box.x + box.width / 2, box.y + box.height / 2)
  ctx.scale(box.width / 48, box.height / 48)
  ctx.rotate(turn * circle / 4)
  function stroke(path: string, width: number, colour = fg) {
    ctx.lineWidth = width
    ctx.strokeStyle = colour
    ctx.stroke(new Path2D(path))
  }
  function fill(path: string, colour = fg) {
    ctx.fillStyle = colour
    ctx.fill(new Path2D(path))
  }
  // A narrow hem uses two courses instead of four so individual reeds survive downsampling.
  const narrow = Math.min(box.width, box.height) < 100
  if (narrow && (motif === 3 || motif === 5)) ctx.scale(2, 2)
  switch (motif) {
    case 0:
      stroke("M-3 -18L-21 0L-3 18M3 -18L21 0L3 18", 5)
      stroke("M-2 -9L-11 0L-2 9M2 -9L11 0L2 9", 4, accent)
      fill("M0 -4L4 0L0 4L-4 0Z")
      break
    case 1:
      for (let y = -36; y <= 36; y += narrow ? 24 : 12) {
        stroke(`M-36 ${y + 12}l24 -24 24 24 24 -24`, narrow ? 10 : 6, y % 24 ? fg : accent)
      }
      break
    case 2:
      ring(ctx, 19, 8, fg)
      ring(ctx, 12, 3, accent)
      ring(ctx, 6, 6, fg)
      for (let i = 0; i < 20; i++) {
        ctx.rotate(circle / 20)
        stroke("M-1 -16L1 -22", 2.5, bg)
      }
      break
    case 3:
      for (let y = -24; y < 24; y += 12) {
        for (let x = -36; x < 24; x += 12) {
          fill(`M${x + (y % 24 ? 6 : 0)} ${y + 12}l6 -12 6 12Z`, y % 24 ? accent : fg)
        }
      }
      break
    case 4:
      stroke("M-25 -16H-12L0 -4V10M25 16H12L0 4M-25 16H-14V2M25 -16H14V-2M0 -25V-10M0 10V25", 3.5)
      for (const [x, y] of [[-14, 2], [14, -2], [0, 10], [0, -10]]) {
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, circle)
        ctx.fillStyle = accent
        ctx.fill()
        ctx.lineWidth = 2
        ctx.stroke()
      }
      break
    case 5:
      for (let i = -2; i < 2; i++) {
        for (let j = -2; j < 2; j++) {
          ctx.save()
          ctx.translate(i * 12 + 6, j * 12 + 6)
          if ((i + j) % 2) ctx.rotate(circle / 4)
          stroke("M-3 -6V6M3 -6V6", 4, (i + j) % 2 ? fg : accent)
          ctx.restore()
        }
      }
  }
  ctx.restore()
}

export function weave(ctx: Ctx, tray: Box, plan: KangaPlan, empty: boolean) {
  const r = tray.width / 2
  ctx.save()
  ctx.translate(540, tray.y + r)
  ctx.scale(r / 360, r / 360)
  ring(ctx, 180, 360, oat)
  ring(ctx, 354, 12, ink)
  ring(ctx, 343, 7, ivory)
  ring(ctx, 319, 40, ink)
  function braid(radius: number, count: number, slant: number, width: number, colour: string) {
    ctx.save()
    for (let i = 0; i < count; i++) {
      ctx.rotate(circle / count)
      ctx.strokeStyle = i % plan.binding ? colour : clay
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(-slant, radius - 9)
      ctx.lineTo(slant, radius + 9)
      ctx.stroke()
    }
    ctx.restore()
  }
  const reeds = plan.reeds * 2
  const weight = (plan.weave === 1 ? 820 : 1050) / reeds
  const twist = plan.twist * 5
  if (plan.weave === 1) ring(ctx, 319, 40, clay)
  braid(328, reeds, twist, weight, plan.weave === 1 ? ink : ivory)
  braid(310, reeds, plan.weave === 1 ? twist : -twist, weight, plan.weave === 2 ? clay : oat)
  ctx.save()
  const step = circle * 343 / (plan.plaits * 2)
  ctx.setLineDash([step / plan.dash, step - step / plan.dash])
  ring(ctx, 343, 7, ink)
  ctx.restore()
  ring(ctx, 295, 8, ink)
  ring(ctx, 288, 6, ivory)
  if (empty) {
    for (let i = 0; i < 8; i++) {
      const radius = 270 - i * 22
      ring(ctx, radius, 20, i % 2 ? clay : ink)
      braid(radius, plan.plaits * (i < 4 ? 3 : 2), (i % 2 ? -5 : 5) * plan.twist, 6, ivory)
    }
    ring(ctx, 52, 104, ink)
  }
  ctx.restore()
}
