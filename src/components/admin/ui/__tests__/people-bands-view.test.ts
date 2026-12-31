import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { AccountsBandView, InboxBandView, ReviewBandView, TeamBandView } from "../PeopleBands"

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

const now = new Date("2026-12-27T09:00:00Z")
const ok = <T>(value: T) => ({ ok: true as const, value })
const review = (n: number) =>
  renderToStaticMarkup(
    h(ReviewBandView, {
      now,
      data: { ages: ok<[number, number, number]>([0, 0, n]), months: ok(n ? [{ month: "2026-05", n }] : []), stages: ok<Record<string, number>>(n ? { PENDING: n } : {}) },
    }),
  )

describe("bands", () => {
  it("draws nothing for a role without the permission", () => {
    for (const out of [
      renderToStaticMarkup(h(ReviewBandView, { data: null, now })),
      renderToStaticMarkup(h(InboxBandView, { data: null, now })),
      renderToStaticMarkup(h(TeamBandView, { data: null })),
      renderToStaticMarkup(h(AccountsBandView, { data: null, now })),
    ])
      expect(out).toBe("")
  })

  it("says none and one in words", () => {
    expect(review(0)).toContain("Nothing is open.")
    expect(review(0)).toContain("Nothing received yet.")
    expect(review(0)).not.toContain("<svg")
    expect(review(1)).toContain("1 open, over 3 weeks old.")
    expect(review(1)).toContain("1 received, waiting.")
    expect(review(1)).not.toContain("<svg")
  })

  it("draws many, with the losses written", () => {
    const out = review(28)
    expect(out).toContain("adm-matrix")
    expect(out).toContain("<svg")
    expect(out).toContain("28 waiting")
  })

  it("handles 0, 1 and many in the inbox, team and account bands", () => {
    const inbox = (n: number) => renderToStaticMarkup(h(InboxBandView, { now, data: { ages: ok<[number, number, number]>([n, 0, 0]), weeks: ok(n ? [{ day: "2026-12-21", n }] : []) } }))
    const team = (n: number) => renderToStaticMarkup(h(TeamBandView, { data: { roles: ok(n ? [{ label: "Lead", value: n }, ...(n > 1 ? [{ label: "Host", value: 1 }] : [])] : []) } }))
    const accounts = (n: number) =>
      renderToStaticMarkup(h(AccountsBandView, { now, data: { roles: ok(n ? [{ role: "MEMBER", n }] : []), months: ok(n ? [{ month: "2026-12", n }] : []) } }))
    expect(inbox(0)).toContain("Nothing received in the last 26 weeks.")
    expect(inbox(1)).toContain("1 received in the last 26 weeks")
    expect(inbox(3)).toContain("<svg")
    expect(team(0)).toContain("No members yet.")
    expect(team(1)).toContain("1 member: Lead.")
    expect(team(5)).toContain("adm-bars")
    expect(accounts(0)).toContain("No accounts yet.")
    expect(accounts(1)).toContain("1 account: Member.")
    expect(accounts(6)).toContain("<svg")
  })

  it("leaves the team band out when everyone has the same role", () => {
    expect(renderToStaticMarkup(h(TeamBandView, { data: { roles: ok([{ label: "Lead", value: 6 }]) } }))).toBe("")
  })

  it("names what did not load and keeps the rest", () => {
    const out = renderToStaticMarkup(h(InboxBandView, { now, data: { ages: { ok: false }, weeks: ok([]) } }))
    expect(out).toContain("The ages could not load.")
    expect(out).toContain("Received by week")
  })
})
