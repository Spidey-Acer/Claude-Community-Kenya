// POST /api/resend-verification: the fresh verification token is stored only
// as its sha256 (hex); the raw token goes out in the email link.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: {} },
}))
vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { email: "member@example.com" } })),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("@/lib/email", () => ({ sendEmailVerificationEmail: vi.fn(async () => true) }))

import { prisma } from "@/lib/prisma"
import { sendEmailVerificationEmail } from "@/lib/email"
import { POST } from "../route"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function resend(): NextRequest {
  return new NextRequest("http://localhost/api/resend-verification", { method: "POST" })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u1",
    email: "member@example.com",
    firstName: "Wanjiru",
    emailVerified: false,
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
