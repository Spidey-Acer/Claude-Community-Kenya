import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { claimAutoStart, scrollBehaviour, tourSteps } from "../guide/tour-logic"
import { Redio } from "../guide/Redio"
import { TourPanel } from "../guide/TourPanel"

const info = { firstName: "Amina", opensAt: "2026-12-31T17:00:00+03:00", eventDate: "2026-12-31" }
const all = () => true
const fakeStorage = () => {
  const map = new Map<string, string>()
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }
}

describe("tour steps", () => {
  it("has six steps in order, welcoming by first name", () => {
    const steps = tourSteps(info, all)
    expect(steps.map((s) => s.id)).toEqual(["welcome", "community", "card", "entry", "resources", "bye"])
    expect(steps[0].title).toBe("Karibu, Amina")
    expect(steps[1].text).toContain("Claude is an AI assistant made by Anthropic")
    expect(steps[1].text).toContain("independent community")
    expect(steps[3].text).toContain("opens at 5 PM on Thursday")
    expect(steps[5].title).toBe("See you Thursday")
  })

  it("skips a section the dashboard does not have", () => {
    const steps = tourSteps(info, (section) => section !== "Your card")
    expect(steps.map((s) => s.id)).toEqual(["welcome", "community", "entry", "resources", "bye"])
  })

  it("names no opening time when none is set", () => {
    expect(tourSteps({ ...info, opensAt: null }, all)[3].text).not.toMatch(/opens/)
  })
})

describe("once per person and device", () => {
  it("starts by itself once, and separately for another person", () => {
    const storage = fakeStorage()
    expect(claimAutoStart(() => storage, "u1")).toBe(true)
    expect(claimAutoStart(() => storage, "u1")).toBe(false)
    expect(claimAutoStart(() => storage, "u2")).toBe(true)
  })

  it("never starts by itself when the device cannot remember", () => {
    expect(claimAutoStart(() => { throw new Error("private mode") }, "u1")).toBe(false)
  })
})

describe("reduced motion and the screen reader", () => {
  it("jumps instead of gliding", () => {
    expect(scrollBehaviour(true)).toBe("auto")
    expect(scrollBehaviour(false)).toBe("smooth")
  })

  it("only animates when motion is welcome", () => {
    const html = renderToStaticMarkup(createElement(Redio, { pose: "talk" }))
    const [still, moving] = html.split("@media (prefers-reduced-motion: no-preference)")
    expect(still).not.toMatch(/animation|transition/)
    expect(moving).toMatch(/animation/)
    expect(html).toContain('aria-hidden="true"')
  })

  it("is a labelled, non-modal dialog with named buttons and Skip on every step", () => {
    const steps = tourSteps(info, all)
    steps.forEach((step, index) => {
      const html = renderToStaticMarkup(createElement(TourPanel, { step, index, count: steps.length, onNext: () => {}, onSkip: () => {} }))
      expect(html).toContain('role="dialog"')
      expect(html).toContain('aria-modal="false"')
      expect(html).toContain('aria-labelledby="tour-title"')
      expect(html).toContain(">Skip</button>")
      expect(html).toContain(index === steps.length - 1 ? ">Done</button>" : ">Next</button>")
    })
  })
})
