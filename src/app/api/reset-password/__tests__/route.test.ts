// POST /api/reset-password: the submitted token is hashed with sha256 (hex)
// and looked up by that hash, matching what /api/forgot-password stores. The
// raw token is never used as a database key.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: {} },
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "bcrypt-hash") } }))

import { prisma } from "@/lib/prisma"
import { POST } from "../route"

const RAW_TOKEN = "a".repeat(64)
const STORED = createHash("sha256").update(RAW_TOKEN).digest("hex")
const NEW_PASSWORD = "correct horse battery"

function reset(token: string): NextRequest {
  return new NextRequest("http://localhost/api/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password: NEW_PASSWORD }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  // Behaves like the unique index: only the stored hash finds the user.
  vi.mocked(prisma.user.findUnique).mockImplementation((async (args: {
    where: { passwordResetToken?: string }
  }) =>
    args.where.passwordResetToken === STORED
      ? { id: "u1", active: true, passwordResetExpires: new Date(Date.now() + 60_000) }
      : null) as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

describe("POST /api/reset-password token lookup", () => {
  it("looks the user up by sha256 of the submitted token and resets", async () => {
    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(200)
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { passwordResetToken: STORED } })
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { passwordHash: "bcrypt-hash", passwordResetToken: null, passwordResetExpires: null },
    })
  })

  it("refuses the stored hash itself, so a leaked column value is not a reset link", async () => {
    const res = await POST(reset(STORED))

    expect(res.status).toBe(400)
    expect(prisma.user.update).not.toHaveBeenCalled()
  })
})
