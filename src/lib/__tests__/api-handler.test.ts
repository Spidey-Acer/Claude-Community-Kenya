import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

vi.mock("@/lib/csrf", () => ({
  withCsrfProtection: vi.fn(),
}))

vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(),
}))

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(),
  perMember: vi.fn(),
  tooManyRequests: vi.fn(),
}))

import { createHandler } from "@/lib/api-handler"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit as rateLimitFn, perMember, tooManyRequests } from "@/lib/rate-limit"

const mockCsrf = vi.mocked(withCsrfProtection)
const mockPermission = vi.mocked(checkApiPermission)
const mockRateLimit = vi.mocked(rateLimitFn)
const mockPerMember = vi.mocked(perMember)
const mockTooManyRequests = vi.mocked(tooManyRequests)

const testUser = { id: "u1", name: "Test", email: "test@example.com", role: "ADMIN" as const }

function makeRequest(body?: unknown): NextRequest {
  if (body !== undefined) {
    return new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    })
  }
  return new NextRequest("http://localhost/api/test", { method: "POST" })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCsrf.mockReturnValue(null)
  mockPermission.mockResolvedValue({ authorized: true, user: testUser })
  mockPerMember.mockImplementation((config) => config as never)
})

describe("createHandler", () => {
  it("short-circuits on CSRF failure before checking permission", async () => {
    const csrfResponse = NextResponse.json({ error: "CSRF" }, { status: 403 })
    mockCsrf.mockReturnValue(csrfResponse)

    const handler = createHandler({
      resource: "blog",
      action: "create",
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(403)
    expect(mockPermission).not.toHaveBeenCalled()
  })

  it("returns permission failure response", async () => {
    const forbiddenResponse = NextResponse.json({ error: "Forbidden" }, { status: 403 })
    mockPermission.mockResolvedValue({ authorized: false, response: forbiddenResponse })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(403)
  })

  it("skips CSRF when csrf: false", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "view",
      csrf: false,
      handler: async () => NextResponse.json({ ok: true }),
    })

    await handler(makeRequest())
    expect(mockCsrf).not.toHaveBeenCalled()
  })

  it("returns 400 on invalid JSON body when schema is provided", async () => {
    const schema = z.object({ title: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async () => NextResponse.json({ ok: true }),
    })

    const req = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: "not json",
      headers: { "content-type": "application/json" },
    })

    const res = await handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("Invalid request body")
  })

  it("returns 400 on Zod validation failure with details", async () => {
    const schema = z.object({ title: z.string().min(3) })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest({ title: "" }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("Validation failed")
    expect(data.details).toBeDefined()
  })

  it("does not read body when no schema is provided", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "delete",
      handler: async ({ user }) => {
        expect(user.id).toBe("u1")
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(200)
  })

  it("passes user, params, and validated body to handler", async () => {
    const schema = z.object({ title: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "edit",
      schema,
      handler: async ({ user, params, body }) => {
        expect(user).toEqual(testUser)
        expect(params).toEqual({ id: "123" })
        expect(body).toEqual({ title: "Hello" })
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest({ title: "Hello" }), {
      params: Promise.resolve({ id: "123" }),
    })
    expect(res.status).toBe(200)
  })

  it("works with no params", async () => {
    const schema = z.object({ name: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async ({ body }) => {
        expect(body).toEqual({ name: "test" })
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest({ name: "test" }))
    expect(res.status).toBe(200)
  })

  it("returns 429 with standard text and headers when rate limit fails", async () => {
    const tooManyResponse = NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429 }
    )
    mockRateLimit.mockResolvedValue({
      success: false, limit: 30, remaining: 0, reset: 9999999,
      headers: { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": "9999999", "Retry-After": "60" },
    })
    mockTooManyRequests.mockReturnValue(tooManyResponse)

    const handlerFn = vi.fn()
    const handler = createHandler({
      resource: "blog",
      action: "create",
      rateLimit: { name: "ADMIN", maxRequests: 30, windowInSeconds: 60 },
      handler: handlerFn,
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(429)
    expect(handlerFn).not.toHaveBeenCalled()
  })

  it("checks permission before rate-limiting", async () => {
    const forbiddenResponse = NextResponse.json({ error: "Forbidden" }, { status: 403 })
    mockPermission.mockResolvedValue({ authorized: false, response: forbiddenResponse })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      rateLimit: { name: "ADMIN", maxRequests: 30, windowInSeconds: 60 },
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(403)
    expect(mockRateLimit).not.toHaveBeenCalled()
  })

  it("counts rate limit per user via perMember", async () => {
    mockRateLimit.mockResolvedValue({
      success: true, limit: 30, remaining: 29, reset: 9999999,
      headers: { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "29", "X-RateLimit-Reset": "9999999" },
    })

    const rlConfig = { name: "ADMIN", maxRequests: 30, windowInSeconds: 60 }
    const handler = createHandler({
      resource: "blog",
      action: "create",
      rateLimit: rlConfig,
      handler: async () => NextResponse.json({ ok: true }),
    })

    await handler(makeRequest())
    expect(mockPerMember).toHaveBeenCalledWith(expect.objectContaining(rlConfig), "u1")
  })

  it("skips rate limiting when no rateLimit config is provided", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "view",
      handler: async () => NextResponse.json({ ok: true }),
    })

    await handler(makeRequest())
    expect(mockRateLimit).not.toHaveBeenCalled()
  })

  it("still runs CSRF on schema-less DELETE", async () => {
    const csrfResponse = NextResponse.json({ error: "CSRF" }, { status: 403 })
    mockCsrf.mockReturnValue(csrfResponse)

    const handler = createHandler({
      resource: "blog",
      action: "delete",
      handler: async () => NextResponse.json({ ok: true }),
    })

    const req = new NextRequest("http://localhost/api/test", { method: "DELETE" })
    const res = await handler(req)
    expect(res.status).toBe(403)
    expect(mockCsrf).toHaveBeenCalled()
  })

  it("schema-less context has no body key", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "view",
      handler: async (ctx) => {
        // @ts-expect-error body should not exist on schema-less context
        expect(ctx.body).toBeUndefined()
        expect("body" in ctx).toBe(false)
        return NextResponse.json({ ok: true })
      },
    })

    await handler(makeRequest())
  })
})
