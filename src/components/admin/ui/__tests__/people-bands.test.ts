import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { hasPermission, type AdminResource, type UserRole } from "@/lib/rbac"
import type { Can } from "../nav"
import { ReviewBandView } from "../PeopleBands"
import { accountsBand, inboxBand, reviewBand, teamBand } from "../people-bands"
import { flowStages, onlyOne, ageSentence, monthPoints, weekPoints, roleRows } from "../people-bands-math"

const db = vi.hoisted(() => ({ calls: [] as string[], sql: [] as string[], fail: "" }))

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

vi.mock("@/lib/prisma", () => {
  const answer = (what: string, sql = "") => async () => {
    db.calls.push(what)
    db.sql.push(sql)
    if (db.fail && (what.includes(db.fail) || sql.includes(db.fail))) throw new Error("down")
    return []
  }
  return {
    prisma: new Proxy({}, {
      get: (_t, model: string) =>
        model === "$queryRaw"
          ? // Raw reads are named by the fixed words passed in, or the table written in the query.
            (sql: TemplateStringsArray, ...values: { sql?: string }[]) =>
              answer(`raw ${values.find((v) => v.sql)?.sql ?? /FROM (\w+)/.exec(sql.join(" "))![1]}`, sql.join("?"))()
          : { groupBy: () => answer(model)() },
    }),
  }
})

const now = new Date("2026-12-27T09:00:00Z")
const can = (role: UserRole): Can => (resource, action) => hasPermission(role, resource, action)

beforeEach(() => {
  db.calls = []
  db.sql = []
  db.fail = ""
})

describe("band permissions", () => {
  const bands: [AdminResource, (c: Can) => Promise<unknown>, number][] = [
    ["applications", (c) => reviewBand("applications", c, now), 3],
    ["speakers", (c) => reviewBand("speakers", c, now), 3],
    ["demos", (c) => reviewBand("demos", c, now), 3],
    ["ideas", (c) => reviewBand("ideas", c, now), 3],
    ["volunteers", (c) => reviewBand("volunteers", c, now), 3],
    ["contact", (c) => inboxBand("contact", c, now), 2],
    ["reports", (c) => inboxBand("reports", c, now), 2],
    ["team", (c) => teamBand(c), 1],
    ["users", (c) => accountsBand(c), 2],
  ]
  it.each(bands)("%s reads nothing for a role that may not view it", async (resource, read, calls) => {
    for (const role of ["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"] as const) {
      db.calls = []
      const value = await read(can(role))
      if (hasPermission(role, resource, "view")) expect(db.calls).toHaveLength(calls)
      else {
        expect(value).toBeNull()
        expect(db.calls).toEqual([])
      }
    }
  })

  it("lets one instrument fail alone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.fail = "joinApplication"
    const band = await reviewBand("applications", can("ADMIN"), now)
    expect([band!.ages.ok, band!.months.ok, band!.stages.ok]).toEqual([true, true, false])
  })
})

describe("months", () => {
  const byMonth = "YYYY-MM'"

  it("counts 31 December 22:30 UTC in January, as Nairobi does", async () => {
    await reviewBand("applications", can("ADMIN"), now)
    await accountsBand(can("ADMIN"))
    const queries = db.sql.filter((sql) => sql.includes(byMonth))
    expect(queries).toHaveLength(2)
    // The database shifts each row three hours before it takes the month.
    for (const sql of queries) expect(sql).toContain(`to_char("createdAt" + interval '3 hours', 'YYYY-MM')`)
    const points = monthPoints([{ month: "2027-01", n: 1 }], new Date("2026-12-31T22:30:00Z"))
    expect(points.at(-1)).toEqual({ label: "Jan 2027", value: 1 })
  })

  it("leaves the page standing when the month query throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.fail = byMonth
    const band = await reviewBand("applications", can("ADMIN"), now)
    expect([band!.ages.ok, band!.months.ok, band!.stages.ok]).toEqual([true, false, true])
    const out = renderToStaticMarkup(createElement(ReviewBandView, { data: band, now }))
    expect(out).toContain("The counts over time could not load.")
    expect(out).toContain("Age of the open ones")
    expect((await accountsBand(can("ADMIN")))!.months.ok).toBe(false)
  })
})

describe("band arithmetic", () => {
  it("writes the losses between received, decided and approved", () => {
    expect(flowStages({ PENDING: 3, UNDER_REVIEW: 1, APPROVED: 4, REJECTED: 2 })).toEqual({
      total: 10,
      stages: [
        { label: "Received", value: 10 },
        { label: "Decided", value: 6, gap: "4 waiting" },
        { label: "Approved", value: 4, gap: "2 rejected" },
      ],
    })
    expect(flowStages({}).total).toBe(0)
    expect(flowStages({ APPROVED: 2 }).stages.map((s) => s.gap)).toEqual([undefined, "", ""])
  })

  it("says one open item in words", () => {
    expect(ageSentence([0, 0, 0])).toBe("Nothing is open.")
    expect(ageSentence([1, 0, 0])).toBe("1 open, under 1 week old.")
    expect(ageSentence([0, 1, 0])).toBe("1 open, 1 to 3 weeks old.")
    expect(ageSentence([0, 0, 1])).toBe("1 open, over 3 weeks old.")
    expect(ageSentence([1, 1, 0])).toBeNull()
  })

  it("counts twelve Nairobi months, empty ones as zero", () => {
    const points = monthPoints([{ month: "2026-05", n: 15 }, { month: "2025-01", n: 9 }], now)
    expect(points).toHaveLength(12)
    expect(points[11]).toEqual({ label: "Dec 2026", value: 0 })
    expect(points.find((p) => p.label === "May 2026")?.value).toBe(15)
    expect(points.reduce((n, p) => n + p.value, 0)).toBe(15)
  })

  it("keeps at most 26 weeks, ending this week", () => {
    expect(weekPoints([], now)).toEqual([])
    const points = weekPoints([{ day: "2025-01-06", n: 4 }, { day: "2026-12-21", n: 2 }], now)
    expect(points).toHaveLength(26)
    expect(points[25].value).toBe(2)
    // The axis is short so the ends never wrap.
    expect(points[25].axis).toBe("21 Dec")
    expect(points.reduce((n, p) => n + p.value, 0)).toBe(2)
  })

  it("has a sentence for too little data", () => {
    expect(onlyOne([], "received in the last 12 months")).toBe("Nothing received in the last 12 months.")
    expect(onlyOne([{ label: "May 2026", value: 1 }, { label: "Jun 2026", value: 0 }], "received in the last 12 months")).toBe("1 received in the last 12 months, in May 2026.")
    expect(onlyOne([{ label: "May 2026", value: 2 }], "received in the last 12 months")).toBeNull()
  })

  it("names the account roles", () => {
    expect(roleRows([{ role: "SUPER_ADMIN", n: 1 }, { role: "MEMBER", n: 567 }])).toEqual([
      { label: "Super admin", value: 1 },
      { label: "Member", value: 567 },
    ])
  })
})
