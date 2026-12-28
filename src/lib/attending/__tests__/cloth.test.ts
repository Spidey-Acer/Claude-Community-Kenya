import { describe, expect, it } from "vitest"
import { CLOTH_MIXES, clay, ink, ivory, oat } from "../cloth-colours"
import { CLOTH_HEIGHTS, clothLayout, fitName, photoCrop } from "../cloth-layout"
import { kangaPlan, nameClothPlan } from "../cloth-plan"
import { CARD_LINES } from "../card-lines"
import { QR_ROWS, QR_SIZE } from "../card-qr"

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe("cloth colours", () => {
  for (const [design, mixes] of Object.entries(CLOTH_MIXES)) {
    it(`checks every text pair and globe ground for ${design}`, () => {
      expect(new Set(mixes.map(m => m.label)).size).toBe(4)
      for (const { pairs, dyes } of mixes) {
        expect(pairs.field.background).not.toBe(ink)
        for (const dye of dyes) expect([clay, ivory, ink, oat]).toContain(dye)
        for (const { background, text } of Object.values(pairs)) {
          const a = luminance(background)
          const b = luminance(text)
          expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }
})

describe("seeded cloth", () => {
  for (const [design, plan] of Object.entries({
    kanga: kangaPlan,
    cloth: (name: string, shuffle: number) => nameClothPlan(name, shuffle, 9),
  })) {
    it(`repeats exactly and gives 99% distinct ${design} plans`, () => {
      expect(plan("Bo", 42)).toEqual(plan("Bo", 42))
      const names = Array.from({ length: 500 }, (_, i) => JSON.stringify(plan(`Sample ${i}`, 0)))
      const shuffles = Array.from({ length: 200 }, (_, i) => JSON.stringify(plan("Peter Kibet", i)))
      expect(new Set(names).size).toBeGreaterThanOrEqual(495)
      expect(new Set(shuffles).size).toBeGreaterThanOrEqual(198)
    })
  }
  it("fills every row, including short names and the extended photo-free field", () => {
    for (const name of ["Bo", "Chebet", "Wanjiru Achieng Naliaka Mutua"]) {
      for (const count of [9, 12, 24]) {
        const tiles = nameClothPlan(name, 0, count)
        expect(tiles).toHaveLength(count)
        for (const { motif, turn, order } of tiles) {
          expect(motif).toBeGreaterThanOrEqual(0)
          expect(motif).toBeLessThan(6)
          expect(turn).toBeLessThan(4)
          expect(order).toBeLessThan(6)
        }
      }
    }
  })
})

describe("cloth layout", () => {
  it("keeps the story safe and the photo clear of text at every size", () => {
    for (const size of ["square", "portrait", "story"] as const) {
      for (const design of ["kanga", "name-cloth"] as const) {
        for (const rows of [1, 2]) {
          const l = clothLayout(design, size, rows)
          expect(l.height).toEqual(CLOTH_HEIGHTS[size])
          expect(l.photo.y + l.photo.height).toEqual(l.name.y)
          expect(l.tray.y + l.tray.height).toBeGreaterThan(l.name.y)
          expect(l.aperture.y).toBeGreaterThanOrEqual(l.top)
          expect(l.photo.y).toBeGreaterThanOrEqual(l.top)
          expect(l.qr.y % 2).toBe(0)
          expect(l.qr.x % 2).toBe(0)
          expect(l.qr.y + QR_SIZE).toBeLessThanOrEqual(l.end)
          expect(l.globe.y + l.globe.size).toBeLessThanOrEqual(l.end)
          expect(l.globe.x + l.globe.size).toBeLessThan(l.details.x - l.details.width / 2)
          expect(l.details.x + l.details.width / 2).toBeLessThan(l.qr.x)
          expect(l.name.y + l.name.height).toEqual(l.saying.y)
          expect(l.footer.height).toBeGreaterThan(QR_SIZE)
          expect(l.footer.y + l.footer.height).toBe(size === "story" ? 1650 : l.end)
          if (size === "story") expect(l.top).toBe(270)
        }
      }
    }
  })

  it("retains case, tildes and complete names", () => {
    for (const value of ["Mũthoni Wambũi Nyakĩo", "Bo", "Wanjiru Achieng Naliaka Mutua"]) {
      const fit = fitName(value, 914, 144, s => s.length * 0.56)
      expect(fit.lines.join(" ")).toBe(value)
      expect(fit.px).toBeGreaterThanOrEqual(76)
      expect(fit.lines.length).toBeLessThanOrEqual(2)
    }
  })

  it("keeps a long word whole until the 34px floor requires a break", () => {
    const word = "A".repeat(40)
    const fit = fitName(word, 908, 144, s => s.length * 0.55)
    expect(fit.lines).toEqual([word])
    expect(fit.px).toBeLessThan(76)
    expect(fit.px).toBeGreaterThanOrEqual(34)
    const wide = fitName("W".repeat(40), 908, 144, s => s.length)
    expect(wide.lines.join("")).toEqual("W".repeat(40))
    expect(wide.lines).toHaveLength(2)
    for (const line of wide.lines) expect(line.length * wide.px).toBeLessThanOrEqual(908)
  })

  it("pairs distinct border motifs and gives the name cloth even footer gaps", () => {
    for (let shuffle = 0; shuffle < 200; shuffle++) {
      const plan = kangaPlan("Peter Kibet", shuffle)
      expect(plan.motif).not.toEqual(plan.companion)
    }
    for (const size of ["portrait", "square", "story"] as const) {
      const { globe, details, qr, height } = clothLayout("name-cloth", size, 1)
      expect(globe.x).toBeGreaterThanOrEqual(36)
      expect(qr.x + QR_SIZE).toBeLessThanOrEqual(1080 - 36)
      expect(qr.y + QR_SIZE).toBeLessThanOrEqual(height - 36)
      expect(details.x - globe.x - globe.size).toEqual(qr.x - details.x)
    }
  })

  it("covers rectangular photos without distortion or out-of-range crops", () => {
    const box = clothLayout("name-cloth", "portrait", 1).photo
    for (const [w, h] of [[1000, 3000], [3000, 1000]]) {
      for (const pan of [-2, 0, 2]) {
        for (const zoom of [0, 1, 2, 5]) {
          const rect = photoCrop(w, h, box, { zoom, panX: pan, panY: -pan })
          expect(rect.width / rect.height).toBeCloseTo(box.width / box.height)
          expect(Math.min(rect.x, rect.y)).toBeGreaterThanOrEqual(0)
          expect(rect.x + rect.width).toBeLessThanOrEqual(w)
          expect(rect.y + rect.height).toBeLessThanOrEqual(h)
        }
      }
    }
  })

  it("ships nine sayings and a square QR with four clear modules per side", () => {
    expect(new Set(Object.values(CARD_LINES).flat()).size).toBe(9)
    expect(QR_SIZE).toBeGreaterThanOrEqual(190)
    expect(QR_SIZE).toBe(6 * (QR_ROWS.length + 8))
    for (const row of QR_ROWS) expect(row).toMatch(/^[01]{29}$/)
  })
})
