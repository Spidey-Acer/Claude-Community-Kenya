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
const flags = vi.hoisted(() => ({ verify: true }))
vi.mock("@/lib/email-verification", () => ({
  get REQUIRE_EMAIL_VERIFICATION() {
    return flags.verify
  },
}))
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "bcrypt-hash") } }))

import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { sendEmailVerificationEmail } from "@/lib/email"
import { POST } from "../route"

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

function signup(extra: object = {}): NextRequest {
  return new NextRequest("http://localhost/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName: "Wanjiru",
      lastName: "Kamau",
      email: "member@example.test",
      password: "correct horse battery",
      ...extra,
    }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  flags.verify = true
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

describe("POST /api/signup answers", () => {
  const answer = async (res: Response) => ({ status: res.status, body: await res.json() })

  it.each([true, false])("says the same for a new and a taken address (verification %s)", async (on) => {
    flags.verify = on
    const fresh = await answer(await POST(signup()))
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "u0" } as never)
    const taken = await answer(await POST(signup()))

    expect(taken).toEqual(fresh)
    // The slow hash runs on both paths. The mail call runs for a new address
    // only, so timing can still differ, and a refused mail answers differently.
    expect(bcrypt.hash).toHaveBeenCalledTimes(2)
    expect(prisma.user.create).toHaveBeenCalledTimes(1)
  })

  it("never reports a refused mail as success", async () => {
    vi.mocked(sendEmailVerificationEmail).mockResolvedValueOnce(false)
    const { status, body } = await answer(await POST(signup()))
    expect(status).toBe(502)
    expect(body.success).toBe(false)
    expect(body.error).toContain("could not send")
  })

  it("leaves the address unproven while verification is off", async () => {
    flags.verify = false
    await POST(signup())
    expect(vi.mocked(prisma.user.create).mock.calls[0][0].data).not.toHaveProperty("emailConfirmedAt")
  })

  it("carries a same-site callback into the confirmation link and drops any other", async () => {
    const link = (call: number) => new URL(vi.mocked(sendEmailVerificationEmail).mock.calls[call][0].verifyUrl)
    await POST(signup({ callbackUrl: "/dashboard/card" }))
    await POST(signup({ callbackUrl: "//evil.example.test" }))
    expect(link(0).searchParams.get("callbackUrl")).toBe("/dashboard/card")
    expect(link(1).searchParams.has("callbackUrl")).toBe(false)
  })
})
