// POST /api/verify-email: the submitted token is hashed with sha256 (hex)
// and looked up by that hash, matching what signup and resend-verification
// store. The raw token is never used as a database key.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { SIGNUP: {} },
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))

import { prisma } from "@/lib/prisma"
import { POST } from "../route"

const RAW_TOKEN = "b".repeat(64)
const STORED = createHash("sha256").update(RAW_TOKEN).digest("hex")

function verify(token: string): NextRequest {
  return new NextRequest("http://localhost/api/verify-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  // Behaves like the unique index: only the stored hash finds the user.
  vi.mocked(prisma.user.findUnique).mockImplementation((async (args: {
    where: { emailVerificationToken?: string }
  }) =>
    args.where.emailVerificationToken === STORED
      ? { id: "u1", active: true, emailVerificationExpires: new Date(Date.now() + 60_000) }
      : null) as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

describe("POST /api/verify-email token lookup", () => {
  it("looks the user up by sha256 of the submitted token and verifies", async () => {
    const res = await POST(verify(RAW_TOKEN))

    expect(res.status).toBe(200)
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { emailVerificationToken: STORED },
    })
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { emailVerified: true, emailVerificationToken: null, emailVerificationExpires: null },
    })
  })

  it("refuses the stored hash itself, so a leaked column value is not a verify link", async () => {
    const res = await POST(verify(STORED))

    expect(res.status).toBe(400)
    expect(prisma.user.update).not.toHaveBeenCalled()
  })
})
