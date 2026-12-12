// Loads the REAL src/auth.ts (by relative path, so vitest.config.ts's "@/auth"
// mock does not apply) with NextAuth replaced by a stub that captures the
// config. Proves the wiring, not just the pure module: authorize() returns the
// credential stamp from the same row as the hash, and the jwt callback is the
// revocation callback. If src/auth.ts stops wiring createJwtCallback, or stops
// passing pwdAt through authorize(), these tests fail.

import { beforeEach, describe, expect, it, vi } from "vitest"
import type { JWT } from "next-auth/jwt"

type Captured = {
  providers: Array<{ authorize: (c: Record<string, unknown>) => Promise<unknown> }>
  callbacks: { jwt: (p: { token: JWT; user?: unknown }) => Promise<JWT | null> }
}
// vi.mock factories are hoisted above imports, so the capture slot must be too.
const captured = vi.hoisted(() => ({}) as { config?: Captured })

vi.mock("next-auth", () => ({
  default: vi.fn((config: Captured) => {
    captured.config = config
    return { auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }
  }),
}))
vi.mock("next-auth/providers/credentials", () => ({ default: (opts: unknown) => opts }))
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn(async () => true) } }))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() } },
}))

import { prisma } from "@/lib/prisma"
import "../auth"

/** The single users row the mocked database holds. */
let row: {
  id: string
  email: string
  passwordHash: string
  firstName: string
  lastName: string
  role: string
  active: boolean
  passwordChangedAt: Date | null
}

beforeEach(() => {
  vi.clearAllMocks()
  row = {
    id: "u1",
    email: "a@example.com",
    passwordHash: "old-hash",
    firstName: "A",
    lastName: "B",
    role: "ADMIN",
    active: true,
    passwordChangedAt: null,
  }
  vi.mocked(prisma.user.findUnique).mockImplementation((async (args: {
    where: { id?: string; email?: string }
  }) => {
    const hit = args.where.id === row.id || args.where.email === row.email
    return hit ? { ...row } : null
  }) as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

function config(): Captured {
  if (!captured.config) throw new Error("src/auth.ts did not call NextAuth")
  return captured.config
}

async function signIn(): Promise<JWT | null> {
  const user = await config().providers[0].authorize({ email: row.email, password: "the-password" })
  return config().callbacks.jwt({ token: { sub: row.id, email: row.email }, user })
}

describe("src/auth.ts wiring", () => {
  it("authorize() returns pwdAt from the same row as the hash", async () => {
    row.passwordChangedAt = new Date("2026-12-12T10:00:00.000Z")

    const user = await config().providers[0].authorize({ email: row.email, password: "the-password" })

    expect(user).toMatchObject({ id: "u1", pwdAt: row.passwordChangedAt.getTime() })
  })

  it("the jwt callback revokes a session whose stamp no longer matches", async () => {
    const token = await signIn()
    expect(token).toMatchObject({ pwdAt: null })

    expect(await config().callbacks.jwt({ token: token as JWT })).toBe(token)

    row.passwordChangedAt = new Date()
    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })

  it("rejects a sign-in in flight: authorize read no stamp, a reset committed after", async () => {
    const user = await config().providers[0].authorize({ email: row.email, password: "the-password" })
    // The reset commits while bcrypt was running, before the token is minted.
    row.passwordChangedAt = new Date(Date.now() - 1_000)
    const token = await config().callbacks.jwt({ token: { sub: row.id }, user })

    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })

  it("revokes the session of a deleted user", async () => {
    const token = await signIn()
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)

    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })
})
