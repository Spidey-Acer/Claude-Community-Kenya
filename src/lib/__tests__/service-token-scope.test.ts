// What the shared service key may do, stated in full: every resource and action
// is listed as allowed or refused, so widening the key fails a test.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

const authMock = vi.hoisted(() => vi.fn())
const headersMock = vi.hoisted(() => vi.fn())

vi.mock("@/auth", () => ({ auth: authMock }))
vi.mock("next/headers", () => ({ headers: headersMock }))

import { checkApiPermission, hasPermission, type Action, type AdminResource } from "@/lib/rbac"
import { csrfProtection } from "@/lib/csrf"

const TOKEN = "a".repeat(64)
const WRONG = "b".repeat(64)

const RESOURCES = [
  "dashboard", "speakers", "demos", "ideas", "applications", "volunteers", "contact",
  "events", "blog", "guides", "projects", "users", "settings", "community", "team",
  "photos", "impact-lab", "reports", "conversations", "partners",
] as const satisfies readonly AdminResource[]
const ACTIONS = ["view", "create", "edit", "delete", "approve"] as const satisfies readonly Action[]

const ALLOWED = new Set([
  "events/view", "events/create", "events/edit",
  "blog/view", "blog/create", "blog/edit",
  "photos/create",
])

const EVERY = RESOURCES.flatMap((resource) =>
  ACTIONS.map((action) => [resource, action, ALLOWED.has(`${resource}/${action}`)] as const),
)

function setAuthorization(value: string): void {
  headersMock.mockResolvedValue(new Headers({ authorization: value }))
}

function post(authorization: string, path = "/api/admin/events", headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost${path}`, { method: "POST", headers: { authorization, ...headers } })
}

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  authMock.mockReset()
  headersMock.mockReset()
  process.env.CCK_SERVICE_TOKEN = TOKEN
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
})

afterEach(() => {
  delete process.env.CCK_SERVICE_TOKEN
  warn.mockRestore()
})

describe("the service key's scope", () => {
  it.each(EVERY)("%s/%s allowed: %s", async (resource, action, allowed) => {
    setAuthorization(`Bearer ${TOKEN}`)
    const result = await checkApiPermission(resource, action)
    expect(result.authorized).toBe(allowed)
    if (!result.authorized) expect(result.response.status).toBe(403)
    expect(authMock).not.toHaveBeenCalled()
  })
})

describe("a signed-in admin keeps every right", () => {
  it.each([
    ["events", ["view", "create", "edit", "delete"]],
    ["blog", ["view", "create", "edit", "delete"]],
    ["photos", ["view", "create", "edit", "delete"]],
    ["community", ["view", "edit", "approve"]],
  ] as const)("on %s", (resource, actions) => {
    for (const action of actions) expect(hasPermission("ADMIN", resource, action)).toBe(true)
  })
})

describe("a wrong key is logged once and never shown", () => {
  function expectOneQuietLine(sent: string) {
    expect(warn).toHaveBeenCalledTimes(1)
    const logged = JSON.stringify(warn.mock.calls)
    expect(logged).not.toContain(sent.slice(0, 4))
    expect(logged).not.toContain(TOKEN.slice(0, 4))
  }

  it("at the permission check, with a 401 and no cookie fallback", async () => {
    setAuthorization(`Bearer ${WRONG}`)
    const result = await checkApiPermission("events", "view")
    expect(result.authorized).toBe(false)
    if (!result.authorized) expect(result.response.status).toBe(401)
    expect(authMock).not.toHaveBeenCalled()
    expectOneQuietLine(WRONG)
  })

  it("at the CSRF gate, which stops the request before the permission check", () => {
    expect(csrfProtection(post(`Bearer ${WRONG}`))?.status).toBe(403)
    expectOneQuietLine(WRONG)
  })

  it("not for the right key, a signed-in request, or a route with its own token", async () => {
    setAuthorization(`Bearer ${TOKEN}`)
    await checkApiPermission("events", "view")
    await checkApiPermission("events", "delete")
    csrfProtection(post(`Bearer ${TOKEN}`))
    csrfProtection(post("Basic abc"))
    csrfProtection(post(`Bearer ${WRONG}`, "/api/blog"))
    expect(warn).not.toHaveBeenCalled()
  })
})
