// A stranger types the address these forms mail, so a refused name sends nothing.
import { NextRequest } from "next/server"
import { describe, expect, it, vi } from "vitest"

const mail = vi.hoisted(() => vi.fn(async () => true))
const write = vi.hoisted(() => vi.fn())

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async () => ({ success: true, headers: new Headers() }),
  RateLimits: new Proxy({}, { get: () => ({}) }),
}))
vi.mock("@/lib/prisma", () => ({ prisma: new Proxy({}, { get: () => new Proxy({}, { get: () => write }) }) }))
vi.mock("@/lib/email", () => new Proxy({}, { get: (_, key) => (key === "then" ? undefined : mail), has: () => true }))

const ADVERT = "Win 5000 now bit.ly/3abc"

describe.each([
  ["signup", () => import("@/app/api/signup/route"), { firstName: ADVERT, lastName: "K" }],
  ["join", () => import("@/app/api/join/route"), { name: ADVERT }],
  ["speakers", () => import("@/app/api/speakers/apply/route"), { name: ADVERT }],
  ["ideas", () => import("@/app/api/ideas/submit/route"), { contactName: ADVERT }],
  ["volunteer", () => import("@/app/api/volunteer/apply/route"), { name: ADVERT }],
] as const)("%s with a link for a name", (_, route, body) => {
  it("is refused with the plain message, and nothing is stored or mailed", async () => {
    const { POST } = await route()
    const response = await POST(new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) }))
    expect(response.status).toBe(400)
    expect(JSON.stringify(await response.json())).toContain("Please enter your name without links.")
    expect(write).not.toHaveBeenCalled()
    expect(mail).not.toHaveBeenCalled()
  })
})
