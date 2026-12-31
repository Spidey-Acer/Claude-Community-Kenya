// POST /api/resend-verification: the fresh verification token is stored only
// as its sha256 (hex); the raw token goes out in the email link.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: { name: "ip" }, PASSWORD_RESET_EMAIL: { name: "mail" } },
}))
vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { email: "member@example.test" } })),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("@/lib/email", () => ({ sendEmailVerificationEmail: vi.fn(async () => true) }))

import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { sendEmailVerificationEmail } from "@/lib/email"
import { POST } from "../route"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function resend(body?: object): NextRequest {
  return new NextRequest("http://localhost/api/resend-verification", {
    method: "POST",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
}

function account(fields: object) {
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u1", email: "member@example.test", firstName: "Wanjiru", active: true,
    emailVerified: true, emailConfirmedAt: null, ...fields,
  } as never)
}

const mailed = () => new URL(vi.mocked(sendEmailVerificationEmail).mock.calls[0][0].verifyUrl)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u1",
    email: "member@example.test",
    firstName: "Wanjiru",
    active: true,
    emailVerified: false,
    emailConfirmedAt: null,
  } as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

describe("POST /api/resend-verification token storage", () => {
  it("stores sha256(token) and emails the raw token", async () => {
    const res = await POST(resend())
    expect(res.status).toBe(200)

    const verifyUrl = vi.mocked(sendEmailVerificationEmail).mock.calls[0][0].verifyUrl
    const emailed = new URL(verifyUrl).searchParams.get("token")
    expect(emailed).toMatch(/^[0-9a-f]{64}$/)

    const stored = vi.mocked(prisma.user.update).mock.calls[0][0].data.emailVerificationToken
    expect(stored).toBe(sha256Hex(emailed!))
    expect(stored).not.toBe(emailed)
  })
})

describe("POST /api/resend-verification rules", () => {
  it("sends for an account marked verified that never proved its address", async () => {
    account({ emailVerified: true, emailConfirmedAt: null })
    expect((await POST(resend())).status).toBe(200)
    expect(sendEmailVerificationEmail).toHaveBeenCalledTimes(1)
  })

  it("sends nothing once the address is proven", async () => {
    account({ emailConfirmedAt: new Date() })
    expect((await POST(resend())).status).toBe(200)
    expect(sendEmailVerificationEmail).not.toHaveBeenCalled()
  })

  it("never reports a refused mail as sent", async () => {
    vi.mocked(sendEmailVerificationEmail).mockResolvedValueOnce(false)
    const res = await POST(resend())
    expect(res.status).toBe(502)
    expect((await res.json()).error).toBe("We could not send it, try again later.")
  })

  it("stops after the per-account cap without sending", async () => {
    vi.mocked(rateLimit)
      .mockResolvedValueOnce({ success: true, headers: {} } as never)
      .mockResolvedValueOnce({ success: false, headers: {} } as never)
    expect((await POST(resend())).status).toBe(429)
    expect(sendEmailVerificationEmail).not.toHaveBeenCalled()
  })

  it("carries a same-site callback into the link and drops any other", async () => {
    await POST(resend({ callbackUrl: "/dashboard/card" }))
    expect(mailed().searchParams.get("callbackUrl")).toBe("/dashboard/card")

    vi.mocked(sendEmailVerificationEmail).mockClear()
    await POST(resend({ callbackUrl: "https://evil.example.test/x" }))
    expect(mailed().searchParams.has("callbackUrl")).toBe(false)
  })
})
