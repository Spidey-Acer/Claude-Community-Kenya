// Loads the REAL src/auth.ts (by relative path, so vitest.config.ts's "@/auth"
// mock does not apply) with NextAuth replaced by a stub that captures the
// config. Proves the wiring, not just the pure module: authorize() returns the
// credential stamp from the same row as the hash, and the jwt callback is the
// revocation callback. If src/auth.ts stops wiring createJwtCallback, or stops
// passing pwdAt through authorize(), these tests fail.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { JWT } from "next-auth/jwt"
import { Auth, type AuthConfig } from "@auth/core"
import { decode, encode } from "@auth/core/jwt"
import { authConfig } from "../auth.config"

type Captured = {
  providers: Array<{ authorize: (c: Record<string, unknown>, request: Request) => Promise<unknown> }>
  callbacks: { jwt: (p: { token: JWT; user?: unknown }) => Promise<JWT | null> }
}
// vi.mock factories are hoisted above imports, so the capture slot must be too.
const captured = vi.hoisted(() => ({}) as { config?: Captured })

vi.mock("next-auth", () => ({
  CredentialsSignin: class extends Error {
    code = "credentials"
  },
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

const signInRequest = () => new Request("http://localhost/api/auth/callback/credentials", { method: "POST" })

async function signIn(): Promise<JWT | null> {
  const user = await config().providers[0].authorize({ email: row.email, password: "the-password" }, signInRequest())
  return config().callbacks.jwt({ token: { sub: row.id, email: row.email }, user })
}

describe("src/auth.ts wiring", () => {
  it("authorize() returns pwdAt from the same row as the hash", async () => {
    row.passwordChangedAt = new Date("2026-12-12T10:00:00.000Z")

    const user = await config().providers[0].authorize({ email: row.email, password: "the-password" }, signInRequest())

    expect(user).toMatchObject({ id: "u1", pwdAt: row.passwordChangedAt.getTime() })
  })

  it("authorize() refuses with the wait once the account's tries are spent", async () => {
    row.email = "locked@example.com"
    const tryPassword = () =>
      config().providers[0].authorize({ email: row.email, password: "the-password" }, signInRequest())
    const bcrypt = (await import("bcryptjs")).default
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never)
    for (let i = 0; i < 10; i++) expect(await tryPassword()).toBeNull()

    vi.mocked(bcrypt.compare).mockResolvedValue(true as never)
    await expect(tryPassword()).rejects.toMatchObject({ code: "locked-15" })
  })

  it("the jwt callback revokes a session whose stamp no longer matches", async () => {
    const token = await signIn()
    expect(token).toMatchObject({ pwdAt: null })

    expect(await config().callbacks.jwt({ token: token as JWT })).toBe(token)

    row.passwordChangedAt = new Date()
    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })

  it("rejects a sign-in in flight: authorize read no stamp, a reset committed after", async () => {
    const user = await config().providers[0].authorize({ email: row.email, password: "the-password" }, signInRequest())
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

  it("reads active and role on the session check", async () => {
    const token = await signIn()
    vi.mocked(prisma.user.findUnique).mockClear()

    await config().callbacks.jwt({ token: token as JWT })

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: row.id },
      select: { passwordChangedAt: true, active: true, role: true },
    })
  })

  it("revokes the session of a deactivated user", async () => {
    const token = await signIn()
    expect(await config().callbacks.jwt({ token: token as JWT })).toBe(token)

    row.active = false
    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })

  it("revokes a session 7 days after sign-in, however active", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    try {
      const signedInAt = Date.now()
      const token = await signIn()

      vi.setSystemTime(signedInAt + 7 * 24 * 60 * 60 * 1000 - 60_000)
      expect(await config().callbacks.jwt({ token: token as JWT })).toBe(token)

      vi.setSystemTime(signedInAt + 7 * 24 * 60 * 60 * 1000 + 60_000)
      expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it("revokes the session of a demoted admin", async () => {
    const token = await signIn()
    expect(token).toMatchObject({ role: "ADMIN" })

    row.role = "MEMBER"
    expect(await config().callbacks.jwt({ token: token as JWT })).toBeNull()
  })
})

// Session length. src/proxy.ts runs NextAuth(authConfig) and re-encodes the
// cookie on nearly every request; src/auth.ts runs NextAuth on the same
// config. Both must mint 24-hour tokens, or the proxy's re-encode (Auth.js's
// 30-day default) silently stretches every session.
describe("session length", () => {
  const KEY = "wiring-test-key-not-used-anywhere-else-0123456789"
  const COOKIE = "authjs.session-token"
  const DAY = 24 * 60 * 60
  const T0 = new Date("2026-12-12T10:00:00.000Z")

  function asCore(cfg: object): AuthConfig {
    return { ...cfg, providers: [], secret: KEY, trustHost: true, basePath: "/api/auth" } as AuthConfig
  }
  const proxyConfig = () => asCore(authConfig)
  const nodeConfig = () => asCore(config())

  async function readSession(cfg: AuthConfig, cookie: string) {
    const res = await Auth(
      new Request("http://localhost/api/auth/session", { headers: { cookie: `${COOKIE}=${cookie}` } }),
      cfg,
    )
    const setCookie = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`)) ?? ""
    return { body: await res.json(), setCookie, value: setCookie.slice(COOKIE.length + 1).split(";")[0] }
  }

  async function mint(): Promise<string> {
    const token = await signIn()
    return encode({ token: token as JWT, secret: KEY, salt: COOKIE, maxAge: 60 })
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(T0)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("the shared config sets a 24-hour JWT session", () => {
    expect(authConfig.session).toEqual({ strategy: "jwt", maxAge: DAY })
    expect(config()).toMatchObject({ session: { strategy: "jwt", maxAge: DAY } })
  })

  it("the cookie the proxy re-issues lives 24 hours", async () => {
    const { body, setCookie, value } = await readSession(proxyConfig(), await mint())

    expect(body?.user?.email).toBe(row.email)
    const expires = /Expires=([^;]+)/i.exec(setCookie)?.[1]
    expect(expires && (Date.parse(expires) - T0.getTime()) / 1000).toBe(DAY)
    const payload = await decode({ token: value, secret: KEY, salt: COOKIE })
    expect(payload && (payload.exp as number) - (payload.iat as number)).toBe(DAY)
  })

  it("a token the proxy issued is refused by both configs once 24 hours pass", async () => {
    const { value } = await readSession(proxyConfig(), await mint())
    vi.setSystemTime(T0.getTime() + (DAY + 60) * 1000)
    const error = vi.spyOn(console, "error").mockImplementation(() => {})

    for (const cfg of [proxyConfig(), nodeConfig()]) {
      const { body, setCookie } = await readSession(cfg, value)
      expect(body).toBeNull()
      expect(setCookie).toMatch(new RegExp(`^${COOKIE}=;`))
    }
    error.mockRestore()
  })
})
