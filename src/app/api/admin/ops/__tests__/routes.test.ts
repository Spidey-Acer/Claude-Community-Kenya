import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const session = vi.hoisted(() => ({ value: null as unknown, authorization: null as string | null }))
vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.value) }))
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers(session.authorization ? { authorization: session.authorization } : {})),
}))
vi.mock("@/lib/ops/site-health", () => ({ getSiteHealth: vi.fn(async () => ({ status: "well" })) }))
vi.mock("@/lib/ops/recent-changes", () => ({ MAX_LIMIT: 100, getRecentChanges: vi.fn(async () => ({ items: [], nextCursor: null })) }))

import { getRecentChanges } from "@/lib/ops/recent-changes"
import { getSiteHealth } from "@/lib/ops/site-health"
import { GET as health } from "../health/route"
import { GET as changes } from "../changes/route"

const signedIn = (role: string) => ({ user: { id: "u1", role } })
const request = (path: string) => new NextRequest(`http://localhost/api/admin/ops/${path}`)

beforeEach(() => {
  session.value = signedIn("ADMIN")
  session.authorization = null
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe.each([["health", health], ["changes", changes]] as const)("GET ops/%s", (name, GET) => {
  it.each(["SUPER_ADMIN", "ADMIN"])("answers %s, private and not stored", async (role) => {
    session.value = signedIn(role)
    const response = await GET(request(name))
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
  })

  it.each([[null, 401], ["MODERATOR", 403], ["MEMBER", 403]] as const)("refuses %s", async (role, status) => {
    session.value = role && signedIn(role)
    expect((await GET(request(name))).status).toBe(status)
  })

  it("refuses the service key, even a valid one", async () => {
    vi.stubEnv("CCK_SERVICE_TOKEN", "t".repeat(48))
    session.authorization = `Bearer ${"t".repeat(48)}`
    expect([401, 403]).toContain((await GET(request(name))).status)
  })
})

describe("GET ops/changes filters", () => {
  it("reads dates as Nairobi days", async () => {
    await changes(request("changes?from=2026-12-01&to=2026-12-02&kind=Event&person=Org&limit=10"))
    expect(getRecentChanges).toHaveBeenCalledWith({
      kind: "Event", person: "Org", limit: 10,
      from: new Date("2026-11-30T21:00:00.000Z"), to: new Date("2026-12-02T20:59:59.999Z"),
    })
  })

  it.each(["from=yesterday", "limit=1000", "person=a%00b", "kind=%00", "cursor=%00", "from=2026-02-30", "to=2026-13-01", "from=0000-01-01"])("refuses %s", async (query) => {
    expect((await changes(request(`changes?${query}`))).status).toBe(400)
  })
})

describe("GET ops/health migration names", () => {
  it.each([["SUPER_ADMIN", true], ["ADMIN", false]])("for %s", async (role, migrationNames) => {
    session.value = signedIn(role)
    await health(request("health"))
    expect(getSiteHealth).toHaveBeenCalledWith({ migrationNames })
  })
})
