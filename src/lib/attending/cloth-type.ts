import type { Box } from "./cloth-layout"

type Ctx = CanvasRenderingContext2D

export function setType(ctx: Ctx, family: string, weight: number, px: number, tracking = 0) {
  ctx.font = `${weight} ${px}px ${family}`
  ctx.letterSpacing = `${tracking}px`
}

// Measure after selecting the actual size, including glyph overhang and browser
// rounding. With no canvas tracking support the same measurement still applies.
export function typeset(
  ctx: Ctx, family: string, weight: number, max: number, content: string | string[], box: Box, tracking = 0,
) {
  const lines = typeof content === "string" ? [content] : content
  for (let px = max; px > 0; px--) {
    setType(ctx, family, weight, px, tracking)
    const metrics = lines.map(line => ctx.measureText(line))
    const gap = Math.round(px * 0.1)
    const heights = metrics.map(m => m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
    const height = heights.reduce((a, b) => a + b) + gap * (lines.length - 1)
    const width = Math.max(...metrics.map(m => Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight)))
    if (height > box.height || width > box.width) continue
    let y = box.y + (box.height - height) / 2
    lines.forEach((line, i) => {
      const m = metrics[i]
      const centre = box.x + box.width / 2
      const x = centre + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2
      ctx.fillText(line, x, y + m.actualBoundingBoxAscent)
      y += heights[i] + gap
    })
    return
  }
}
