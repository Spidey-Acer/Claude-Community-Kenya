// POST /api/signup: with verification on, the database keeps only the
// sha256 (hex) of the email verification token. The raw token goes out in the
// email link and nowhere else.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { SIGNUP: {} },
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), create: vi.fn() } },
}))
vi.mock("@/lib/email", () => ({ sendEmailVerificationEmail: vi.fn(async () => true) }))
vi.mock("@/lib/email-verification", () => ({ REQUIRE_EMAIL_VERIFICATION: true }))
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "bcrypt-hash") } }))

import { prisma } from "@/lib/prisma"
import { sendEmailVerificationEmail } from "@/lib/email"
import { POST } from "../route"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function signup(): NextRequest {
  return new NextRequest("http://localhost/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName: "Wanjiru",
      lastName: "Kamau",
      email: "member@example.com",
      password: "correct horse battery",
    }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
  vi.mocked(prisma.user.create).mockImplementation((async (args: {
    data: { email: string; firstName: string }
  }) => ({ id: "u1", email: args.data.email, firstName: args.data.firstName })) as never)
})

describe("POST /api/signup verification token storage", () => {
  it("stores sha256(token) and emails the raw token", async () => {
    const res = await POST(signup())
    expect(res.status).toBe(200)

    const verifyUrl = vi.mocked(sendEmailVerificationEmail).mock.calls[0][0].verifyUrl
    const emailed = new URL(verifyUrl).searchParams.get("token")
    expect(emailed).toMatch(/^[0-9a-f]{64}$/)

    const stored = vi.mocked(prisma.user.create).mock.calls[0][0].data.emailVerificationToken
    expect(stored).toBe(sha256Hex(emailed!))
    expect(stored).not.toBe(emailed)
  })
})
