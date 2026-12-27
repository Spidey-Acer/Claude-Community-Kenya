// @vitest-environment jsdom
import { act, createElement as h, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BlogBand, CommunityBand, ConversationsBand, EventsBand, GuidesBand, PartnersBand, PhotosBand, type Count } from "../programme-bands"

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

let root: Root
let box: HTMLElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.body.appendChild(document.createElement("div"))
  root = createRoot(box)
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
})
const render = (el: ReactElement) => act(() => root.render(el))
const ok = <T>(value: T) => ({ ok: true as const, value })
const failed = { ok: false as const }
const panels = () => Array.from(box.querySelectorAll("section")).map((s) => s.getAttribute("aria-label"))

const now = new Date("2026-12-27T09:00:00Z")
const titles = new Map([["a", "Build day"], ["b", "Build day"]])
const counts = (...ns: number[]): Count[] => ns.map((n, i) => ({ key: ["a", "b", "c"][i], n }))
const months = (...ns: number[]) => ns.map((value, i) => ({ label: `Month ${i + 1}`, value }))
const event = (id: string) => ({ id, title: `Event ${id}`, city: "Nairobi", date: new Date("2026-06-01T00:00:00Z"), time: "6 PM", status: "COMPLETED" })
const partners = (n: number) => ({ NEW: n, CONTACTED: 0, ACCEPTED: 0, DECLINED: 0 })
const applications = (n: number) => Array.from({ length: n }, () => ({ status: "NEW", createdAt: now }))

/** Each band with `n` rows behind every instrument. */
const BANDS: [string, (n: number) => ReactElement, string[]][] = [
  ["events", (n) => h(EventsBand, { now, season: ok({ events: ["a", "b", "c"].slice(0, n).map(event) }), cities: ok(n ? counts(n) : []), kinds: ok(n ? counts(n) : []) }), ["No events yet.", "1 event so far"]],
  ["conversations", (n) => h(ConversationsBand, { titles, contributions: ok(n ? counts(n) : []), waiting: ok([]) }), ["No contributions yet.", "1 contribution so far"]],
  ["partners", (n) => h(PartnersBand, { now, counts: partners(n), open: ok(applications(n)) }), ["No applications yet.", "1 application so far"]],
  ["photos", (n) => h(PhotosBand, { titles, photos: ok(n ? counts(n) : []), hidden: ok({ hidden: n, of: 9 }) }), ["No photos yet.", "1 photo so far"]],
  ["blog", (n) => h(BlogBand, { months: ok(months(0, n)), statuses: ok(n ? [{ key: "DRAFT", n }] : []) }), ["No posts yet.", "1 post so far"]],
  ["guides", (n) => h(GuidesBand, { state: ok({ published: n, drafts: 0 }), months: ok(months(0, n)) }), ["No guides yet.", "1 guide so far"]],
  ["community", (n) => h(CommunityBand, { statuses: ok(n ? [{ key: "PENDING", n }] : []), months: ok(months(0, n)), reactions: ok(n ? [{ key: "+1", n }] : []) }), ["No reactions yet.", "1 reaction so far"]],
]

describe.each(BANDS)("the %s band", (_name, band, [none, one]) => {
  it("says there is nothing", () => {
    render(band(0))
    expect(box.textContent).toContain(none)
  })
  it("says one is too few to chart", () => {
    render(band(1))
    expect(box.textContent).toContain(one)
  })
  it("draws many, in at most three instruments", () => {
    render(band(3))
    expect(box.textContent).not.toContain(one)
    expect(box.textContent).not.toContain(none)
    expect(panels().length).toBeGreaterThan(1)
    expect(panels().length).toBeLessThanOrEqual(3)
  })
})

describe("what the bands say", () => {
  it("keeps two events with the same title apart", () => {
    render(h(ConversationsBand, { titles, contributions: ok(counts(3, 2)), waiting: ok([]) }))
    expect(box.textContent).toContain("Build day (2)")
    expect(box.textContent).toContain("No questions are waiting.")
  })
  it("adds up the waiting questions of one event's sessions", () => {
    render(h(ConversationsBand, { titles, contributions: ok([]), waiting: ok([{ key: "a", title: "Build day", n: 2 }, { key: "a", title: "Build day", n: 3 }]) }))
    expect(box.querySelector(".adm-readout-figure")!.textContent).toBe("5")
    expect(box.querySelectorAll(".adm-bars li")).toHaveLength(1)
  })
  it("writes no loss between partner states", () => {
    render(h(PartnersBand, { now, counts: { NEW: 3, CONTACTED: 1, ACCEPTED: 0, DECLINED: 0 }, open: ok(applications(3)) }))
    expect(box.textContent).not.toContain("lost")
    expect(box.querySelector('a[aria-label="New, Under 1 week: 3"]')).not.toBeNull()
  })
  it("fails one instrument and keeps the others", () => {
    render(h(CommunityBand, { statuses: failed, months: ok(months(1, 2)), reactions: ok(counts(2)) }))
    expect(box.textContent).toContain("The state counts could not load.")
    expect(box.querySelector(".adm-trend")).not.toBeNull()
    expect(box.querySelector(".adm-bars")).not.toBeNull()
  })
  it("draws nothing for a role that may not see the figures", () => {
    render(h(BlogBand, { months: ok(null), statuses: ok(null) }))
    expect(box.innerHTML).toBe("")
  })
})

describe("what says nothing is left out", () => {
  it("drops the hidden-photos figure when nothing is hidden", () => {
    render(h(PhotosBand, { titles, photos: ok(counts(3, 2)), hidden: ok({ hidden: 0, of: 9 }) }))
    expect(panels()).toEqual(["Per event, top 8"])
  })
  it("heads the partner ages with State, not Kind", () => {
    render(h(PartnersBand, { now, counts: partners(3), open: ok(applications(3)) }))
    expect(box.querySelector(".adm-matrix thead th")!.textContent).toBe("State")
  })
})
