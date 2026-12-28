import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { claimAutoStart, scrollBehaviour, tourSteps } from "../guide/tour-logic"
import { Redio } from "../guide/Redio"
import { TourPanel } from "../guide/TourPanel"

const info = {
  firstName: "Amina", eventDate: "2026-12-31", stage: "open" as const, sent: false,
  opensAt: "2026-12-31T17:00:00+03:00", closesAt: "2026-12-31T20:00:00+03:00", now: new Date("2026-12-29T10:00:00+03:00"),
}
const entryText = (now: string) => tourSteps({ ...info, now: new Date(now) }, all)[3].text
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
    expect(steps[5].title).toBe("See you Thursday")
  })

  it("skips a section the dashboard does not have", () => {
    const steps = tourSteps(info, (section) => section !== "Your card")
    expect(steps.map((s) => s.id)).toEqual(["welcome", "community", "entry", "resources", "bye"])
  })

  it("says when the form opens, before it does", () => {
    expect(entryText("2026-12-31T16:59:00+03:00")).toBe("The form opens at 5 PM on Thursday.")
  })

  it("says the form is open while it is", () => {
    expect(entryText("2026-12-31T17:00:00+03:00")).toBe("The form is open now.")
  })

  it("says entries are closed after closing", () => {
    expect(entryText("2026-12-31T20:00:00+03:00")).toBe("Entries are closed. You can still read yours here.")
  })

  it("names no opening time when none is set", () => {
    expect(tourSteps({ ...info, opensAt: null }, all)[3].text).toBe("The form is open now.")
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

  it("points its antenna straight up, at the section above the panel", () => {
    const html = renderToStaticMarkup(createElement(Redio, { pose: "point" }))
    expect(html).toContain("[data-pose=point] .ant{transform:rotate(-22.5deg)}")
  })

  it("only animates when motion is welcome", () => {
    const html = renderToStaticMarkup(createElement(Redio, { pose: "talk" }))
    const [still, moving] = html.split("@media (prefers-reduced-motion: no-preference)")
    expect(still).not.toMatch(/animation|transition/)
    expect(moving).toMatch(/animation/)
    expect(html).toContain('aria-hidden="true"')
  })

  it("is a labelled, non-modal dialog; Skip on every step but the last, which has only Done", () => {
    const steps = tourSteps(info, all)
    steps.forEach((step, index) => {
      const html = renderToStaticMarkup(createElement(TourPanel, { step, index, count: steps.length, onNext: () => {}, onSkip: () => {} }))
      expect(html).toContain('role="dialog"')
      expect(html).toContain('aria-modal="false"')
      expect(html).toContain('aria-labelledby="tour-title"')
      const last = index === steps.length - 1
      expect(html.includes(">Skip</button>")).toBe(!last)
      expect(html).toContain(last ? ">Done</button>" : ">Next</button>")
    })
  })
})
