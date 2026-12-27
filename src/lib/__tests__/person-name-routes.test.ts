// A stranger types the address these forms mail, so a refused name sends nothing.
import { NextRequest } from "next/server"
import { describe, expect, it, vi } from "vitest"

const mail = vi.hoisted(() => vi.fn(async () => true))
const write = vi.hoisted(() => vi.fn())

const stored = vi.hoisted(() => ({ user: { firstName: "Mohamed", lastName: "bit.ly/old" } }))

vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u", email: "u@example.test" } }) }))
vi.mock("@/lib/rbac", () => ({ checkApiPermission: async () => ({ authorized: true, user: { id: "a" } }) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async () => ({ success: true, headers: new Headers() }),
  perMember: () => ({}),
  RateLimits: new Proxy({}, { get: () => ({}) }),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, { get: () => new Proxy({}, { get: (_, method) => (method === "findUnique" ? async () => stored.user : write) }) }),
}))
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

const send = (body: object) => new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) })

describe("the profile", () => {
  it("saves a phone number beside a stored name that breaks the rule", async () => {
    const { PATCH } = await import("@/app/api/me/route")
    write.mockClear()
    const response = await PATCH(send({ ...stored.user, phone: "0700000000" }))
    expect(response.status).toBe(200)
    expect(write).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ lastName: "bit.ly/old", phone: "0700000000" }) }))
  })

  it("refuses a changed name with a link", async () => {
    const { PATCH } = await import("@/app/api/me/route")
    write.mockClear()
    const response = await PATCH(send({ firstName: ADVERT, lastName: "bit.ly/old" }))
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe("Please enter your name without links.")
    expect(write).not.toHaveBeenCalled()
  })
})

it("the admin user form refuses a name with a link", async () => {
  const { POST } = await import("@/app/api/admin/settings/users/route")
  write.mockClear()
  const response = await POST(send({ firstName: ADVERT, lastName: "K", email: "n@example.test", password: "long enough pw", role: "ADMIN" }))
  expect(response.status).toBe(400)
  expect((await response.json()).error).toBe("Please enter your name without links.")
  expect(write).not.toHaveBeenCalled()
})
