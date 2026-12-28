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
  prisma: { user: { updateMany: vi.fn() } },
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

type Row = { token: string | null; expires: Date; active: boolean; emailConfirmedAt: Date | null }
/** One user row behaving like the real table for this route's one write. */
let row: Row

beforeEach(() => {
  vi.clearAllMocks()
  row = { token: STORED, expires: new Date(Date.now() + 60_000), active: true, emailConfirmedAt: null }
  vi.mocked(prisma.user.updateMany).mockImplementation((async (args: {
    where: { emailVerificationToken: string; emailVerificationExpires: { gt: Date }; active: boolean }
    data: { emailVerificationToken: string | null; emailConfirmedAt: Date }
  }) => {
    const { where, data } = args
    if (row.token !== where.emailVerificationToken || row.active !== where.active) return { count: 0 }
    if (!(row.expires > where.emailVerificationExpires.gt)) return { count: 0 }
    row.token = data.emailVerificationToken
    row.emailConfirmedAt = data.emailConfirmedAt
    return { count: 1 }
  }) as never)
})

describe("POST /api/verify-email", () => {
  it("looks the token up by sha256, proves the address and consumes the token", async () => {
    const res = await POST(verify(RAW_TOKEN))

    expect(res.status).toBe(200)
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { emailVerificationToken: STORED, emailVerificationExpires: { gt: expect.any(Date) }, active: true },
      data: {
        emailVerified: true,
        emailConfirmedAt: expect.any(Date),
        emailVerificationToken: null,
        emailVerificationExpires: null,
      },
    })
    expect(row.emailConfirmedAt).toBeInstanceOf(Date)
  })

  it("works once, even for two requests at the same moment", async () => {
    const results = await Promise.all([POST(verify(RAW_TOKEN)), POST(verify(RAW_TOKEN))])
    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
  })

  it.each([
    ["the stored hash itself", () => undefined, STORED],
    ["an expired link", () => (row.expires = new Date(Date.now() - 1)), RAW_TOKEN],
    ["a deactivated account", () => (row.active = false), RAW_TOKEN],
  ])("refuses %s", async (_name, arrange, token) => {
    arrange()
    expect((await POST(verify(token))).status).toBe(400)
    expect(row.emailConfirmedAt).toBeNull()
  })
})
