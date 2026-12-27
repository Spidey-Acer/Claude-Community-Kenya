// @vitest-environment jsdom
import { act, createElement as h } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { hasPermission, type UserRole } from "@/lib/rbac"
import type { Can } from "@/components/admin/ui/nav"
import { SEASON_FINALE_COHORT } from "@/lib/impact-lab/event-format"
import { labBand, type LabBandData } from "../band/band-data"
import { flow, hourPoints, hourSentence } from "../band/band-math"
import { BandToggle, LabBand, useBandFold } from "../band/LabBand"

const db = vi.hoisted(() => ({ reads: [] as string[], fail: "", status: "LIVE" }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock("@/lib/prisma", () => {
  const answer = (what: string, value: unknown) => async () => {
    db.reads.push(what)
    if (what === db.fail) throw new Error("down")
    return value
  }
  return {
    prisma: {
      impactLabEvent: { findUnique: () => answer("event", { status: db.status })() },
      impactLabMatchRun: { findFirst: answer("run", { id: "run-1" }) },
      impactLabParticipant: { aggregate: answer("people", { _count: { _all: 80, checkedInAt: 61 } }) },
      impactLabSubmission: { count: answer("entries", 40) },
      impactLabScore: { groupBy: answer("scores", [{ teamId: "a" }, { teamId: "b" }]) },
      $queryRaw: answer("hours", [{ hour: "2026-12-31 19", n: 4 }]),
    },
  }
})

const now = new Date("2026-12-31T18:30:00Z") // 21:30 in Nairobi
const can = (role: UserRole): Can => (r, a) => hasPermission(role, r, a)

describe("lab band data", () => {
  beforeEach(() => {
    db.reads = []
    db.fail = ""
    db.status = "LIVE"
  })

  it("reads nothing for a role that may not see the lab", async () => {
    await expect(labBand(SEASON_FINALE_COHORT, can("MEMBER"), now)).resolves.toBeNull()
    expect(db.reads).toEqual([])
  })

  it("counts people for the solo night, with entries by hour while it is live", async () => {
    const band = await labBand(SEASON_FINALE_COHORT, can("MODERATOR"), now)
    expect(band).toMatchObject({
      cohort: SEASON_FINALE_COHORT,
      solo: true,
      people: { ok: true, value: { registered: 80, checkedIn: 61 } },
      entries: { ok: true, value: 40 },
      scored: { ok: true, value: 2 },
    })
    expect(band!.hours).toMatchObject({ ok: true, value: [{ label: "19:00", value: 4 }, { label: "20:00", value: 0 }, { label: "21:00", value: 0 }] })
  })

  it("leaves out entries by hour when the event is not live", async () => {
    db.status = "CLOSED"
    expect((await labBand("x", can("ADMIN"), now))!.hours).toBeNull()
    expect(db.reads).not.toContain("hours")
  })

  it("fails one figure alone and never rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.fail = "scores"
    const band = await labBand("x", can("ADMIN"), now)
    expect([band!.people.ok, band!.entries.ok, band!.scored.ok]).toEqual([true, true, false])
    db.fail = "run"
    expect((await labBand("x", can("ADMIN"), now))!.entries.ok).toBe(false)
  })
})

describe("lab band arithmetic", () => {
  it("names people for a solo night and teams otherwise, with no loss between the two units", () => {
    expect(flow(true, 80, 61, 40, 2).map((s) => s.label)).toEqual(["Registered", "Checked in", "Handed in", "Scored"])
    expect(flow(false, 80, 61, 12, 2).map((s) => s.label)).toEqual(["Registered", "Checked in", "Teams handed in", "Teams scored"])
    expect(flow(false, 80, 61, 12, 2).every((s, i) => !i || s.gap === "")).toBe(true)
  })

  it("fills Nairobi hours from the first entry to now", () => {
    expect(hourPoints([], now)).toEqual([])
    expect(hourPoints([{ hour: "2026-12-31 20", n: 3 }], now)).toEqual([{ label: "20:00", value: 3 }, { label: "21:00", value: 0 }])
  })

  it("says too little in words", () => {
    expect(hourSentence([{ label: "21:00", value: 1 }])).toBe("1 entry, from 21:00.")
    expect(hourSentence([{ label: "21:00", value: 5 }])).toBe("5 entries, from 21:00.")
    expect(hourSentence([{ label: "20:00", value: 1 }, { label: "21:00", value: 2 }])).toBeNull()
  })
})

describe("lab band on screen", () => {
  let root: Root
  let box: HTMLElement
  let wide = false
  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    window.matchMedia = ((q: string) => ({ matches: wide, media: q })) as typeof window.matchMedia
    box = document.body.appendChild(document.createElement("div"))
    root = createRoot(box)
  })
  afterEach(() => {
    act(() => root.unmount())
    box.remove()
  })

  const data = (registered: number, cohort = "x"): LabBandData => ({
    cohort,
    solo: true,
    readAt: now.toISOString(),
    people: { ok: true, value: { registered, checkedIn: Math.min(1, registered) } },
    entries: { ok: true, value: 0 },
    scored: { ok: true, value: 0 },
    hours: null,
  })

  function Host({ value }: { value: Promise<LabBandData | null> }) {
    const fold = useBandFold()
    return h("div", null, h(BandToggle, fold), h("div", { id: "slot" }, h(LabBand, { data: value, cohort: "x", open: fold.open })))
  }
  const show = async (value: LabBandData | null) => {
    const promise = Promise.resolve(value)
    await act(async () => root.render(h(Host, { value: promise })))
  }
  const slot = () => box.querySelector("#slot")!
  const toggle = () => act(() => box.querySelector("button")!.click())

  it("starts folded on a phone, takes no room, and remembers being opened", async () => {
    wide = false
    await show(data(80))
    expect(slot().innerHTML).toBe("")
    toggle()
    expect(slot().textContent).toContain("Checked in")
    expect(localStorage.getItem("cck-impact-lab-band")).toBe("open")
  })

  it("starts open on a desktop and remembers being folded", async () => {
    wide = true
    await show(data(80))
    expect(slot().textContent).toContain("1 of 80")
    toggle()
    expect(slot().innerHTML).toBe("")
    expect(localStorage.getItem("cck-impact-lab-band")).toBe("folded")
  })

  it.each([
    [0, "No one is registered yet."],
    [1, "1 registered, checked in."],
    [3, "1 of 3"],
  ])("handles %i registered", async (n, said) => {
    wide = true
    await show(data(n))
    expect(slot().textContent).toContain(said)
  })

  it("never shows another event's figures", async () => {
    wide = true
    await show(data(80, "other"))
    expect(slot().textContent).not.toContain("1 of 80")
  })
})
