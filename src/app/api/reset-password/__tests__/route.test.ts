// POST /api/reset-password: the submitted token is hashed with sha256 (hex)
// and matched by that hash, matching what /api/forgot-password stores. The
// raw token is never used as a database key. The token is single-use even
// under concurrency: checking it and consuming it is one conditional write.

import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/sign-in-limit", () => ({ clearSignInTries: vi.fn() }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: {} },
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() } },
}))
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "bcrypt-hash") } }))

import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { clearSignInTries } from "@/lib/sign-in-limit"
import { POST } from "../route"

const RAW_TOKEN = "a".repeat(64)
const STORED = createHash("sha256").update(RAW_TOKEN).digest("hex")
const NEW_PASSWORD = "correct horse battery"

type Row = {
  id: string
  email: string
  active: boolean
  passwordHash: string
  passwordResetToken: string | null
  passwordResetExpires: Date | null
}
type Where = {
  id?: string
  active?: boolean
  passwordResetToken?: string
  passwordResetExpires?: { gt: Date }
}

/** One user row with the behaviour of the real table for the calls the route makes. */
let row: Row

function matches(where: Where): boolean {
  if (where.id !== undefined && where.id !== row.id) return false
  if (where.active !== undefined && where.active !== row.active) return false
  if (where.passwordResetToken !== undefined && where.passwordResetToken !== row.passwordResetToken)
    return false
  if (
    where.passwordResetExpires &&
    !(row.passwordResetExpires && row.passwordResetExpires > where.passwordResetExpires.gt)
  )
    return false
  return true
}

function reset(token: string): NextRequest {
  return new NextRequest("http://localhost/api/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password: NEW_PASSWORD }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  row = {
    id: "u1",
    email: "a@example.com",
    active: true,
    passwordHash: "old-hash",
    passwordResetToken: STORED,
    passwordResetExpires: new Date(Date.now() + 60_000),
  }
  vi.mocked(prisma.user.findUnique).mockImplementation((async (args: { where: Where }) =>
    matches(args.where) ? { ...row } : null) as never)
  vi.mocked(prisma.user.update).mockImplementation((async (args: {
    where: Where
    data: Partial<Row>
  }) => {
    Object.assign(row, args.data)
    return { ...row }
  }) as never)
  vi.mocked(prisma.user.updateMany).mockImplementation((async (args: {
    where: Where
    data: Partial<Row>
  }) => {
    if (!matches(args.where)) return { count: 0 }
    Object.assign(row, args.data)
    return { count: 1 }
  }) as never)
})

describe("POST /api/reset-password token lookup", () => {
  it("matches the user by sha256 of the submitted token and resets", async () => {
    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(200)
    expect(row).toMatchObject({
      passwordHash: "bcrypt-hash",
      passwordResetToken: null,
      passwordResetExpires: null,
    })
  })

  it("refuses the stored hash itself, so a leaked column value is not a reset link", async () => {
    const res = await POST(reset(STORED))

    expect(res.status).toBe(400)
    expect(row.passwordHash).toBe("old-hash")
  })

  it("refuses an expired token", async () => {
    row.passwordResetExpires = new Date(Date.now() - 1_000)

    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(400)
    expect(row.passwordHash).toBe("old-hash")
  })

  it("refuses an inactive user", async () => {
    row.active = false

    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(400)
    expect(row.passwordHash).toBe("old-hash")
  })
})

// bcrypt at cost 12 is ~800 ms; a junk token must not buy one.
describe("POST /api/reset-password cheap rejection", () => {
  it("never hashes the new password for an unknown token", async () => {
    const res = await POST(reset("c".repeat(64)))

    expect(res.status).toBe(400)
    expect(bcrypt.hash).not.toHaveBeenCalled()
  })

  it("never hashes the new password for an expired token", async () => {
    row.passwordResetExpires = new Date(Date.now() - 1_000)

    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(400)
    expect(bcrypt.hash).not.toHaveBeenCalled()
  })
})

describe("POST /api/reset-password sign-in tries", () => {
  it("clears them for the account on success only", async () => {
    await POST(reset("c".repeat(64)))
    expect(clearSignInTries).not.toHaveBeenCalled()

    await POST(reset(RAW_TOKEN))
    expect(clearSignInTries).toHaveBeenCalledWith("a@example.com", expect.any(Headers))
  })
})

describe("POST /api/reset-password single use", () => {
  it("lets exactly one of two concurrent resets with the same token succeed", async () => {
    const [a, b] = await Promise.all([POST(reset(RAW_TOKEN)), POST(reset(RAW_TOKEN))])

    expect([a.status, b.status].sort()).toEqual([200, 400])
  })
})

// A reset ends every session issued before it: the route stamps
// passwordChangedAt with the app clock, the same clock as the token's loginTime.
describe("POST /api/reset-password ends other sessions", () => {
  it("stamps passwordChangedAt with the app clock on success", async () => {
    const before = Date.now()

    const res = await POST(reset(RAW_TOKEN))

    expect(res.status).toBe(200)
    const changedAt = (row as Row & { passwordChangedAt?: unknown }).passwordChangedAt
    expect(changedAt).toBeInstanceOf(Date)
    expect((changedAt as Date).getTime()).toBeGreaterThanOrEqual(before)
    expect((changedAt as Date).getTime()).toBeLessThanOrEqual(Date.now())
  })

  it("does not stamp it when the token is refused", async () => {
    const res = await POST(reset("c".repeat(64)))

    expect(res.status).toBe(400)
    expect((row as Row & { passwordChangedAt?: unknown }).passwordChangedAt).toBeUndefined()
  })
})

describe("POST /api/reset-password proves the address", () => {
  const body = { token: RAW_TOKEN, password: NEW_PASSWORD }
  const request = () =>
    new NextRequest("http://localhost/api/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

  it("sets emailConfirmedAt in the same write that consumes the token", async () => {
    row = {
      id: "u1", email: "amina@example.test", active: true, passwordHash: "old",
      passwordResetToken: STORED, passwordResetExpires: new Date(Date.now() + 60_000),
    }
    expect((await POST(request())).status).toBe(200)
    expect(vi.mocked(prisma.user.updateMany).mock.calls[0][0].data).toMatchObject({
      emailConfirmedAt: expect.any(Date),
      emailVerified: true,
      passwordResetToken: null,
    })
  })
})
