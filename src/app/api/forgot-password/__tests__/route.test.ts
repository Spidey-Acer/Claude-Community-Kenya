// POST /api/forgot-password: the reset token is a password-equivalent, so the
// database keeps only its sha256 (hex). The raw token goes out in the email
// link and nowhere else; a database read alone cannot reset anyone's password.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

// Work the route leaves for after the response, run here by `settle`.
const later = vi.hoisted(() => [] as (() => Promise<void>)[])
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => later.push(task),
}))
const settle = async () => {
  for (const task of later.splice(0)) await task()
}
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: {}, PASSWORD_RESET_EMAIL: {} },
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("@/lib/email", () => ({ sendPasswordResetEmail: vi.fn(async () => true) }))

import { prisma } from "@/lib/prisma"
import { sendPasswordResetEmail } from "@/lib/email"
import { POST } from "../route"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function forgot(email: string): NextRequest {
  return new NextRequest("http://localhost/api/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  later.length = 0
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u1",
    email: "member@example.com",
    firstName: "Wanjiru",
    active: true,
  } as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

describe("POST /api/forgot-password token storage", () => {
  it("stores sha256(token) and emails the raw token", async () => {
    const res = await POST(forgot("member@example.com"))
    expect(res.status).toBe(200)
    // The mail leaves after the answer, so a known address is not slower.
    expect(sendPasswordResetEmail).not.toHaveBeenCalled()
    await settle()

    const resetUrl = vi.mocked(sendPasswordResetEmail).mock.calls[0][0].resetUrl
    const emailed = new URL(resetUrl).searchParams.get("token")
    expect(emailed).toMatch(/^[0-9a-f]{64}$/)

    const stored = vi.mocked(prisma.user.update).mock.calls[0][0].data.passwordResetToken
    expect(stored).toBe(sha256Hex(emailed!))
    expect(stored).not.toBe(emailed)
  })

  it("stores and sends nothing for an unknown address", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)

    const res = await POST(forgot("nobody@example.com"))
    expect(res.status).toBe(200)
    expect(prisma.user.update).not.toHaveBeenCalled()
    expect(sendPasswordResetEmail).not.toHaveBeenCalled()
  })
})
