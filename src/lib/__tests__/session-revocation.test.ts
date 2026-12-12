// A credential change ends every other session. Revocation is a version
// check: at sign-in the token stores `pwdAt`, the user's passwordChangedAt as
// read from the SAME row as the hash that was verified. Every later read
// rejects the token unless that value still equals the database value. An
// ordering check on loginTime is not enough: a sign-in that read the old hash
// and was stamped after a reset committed would survive it.
//
// On a non-sign-in call the callback returns the SAME token object, unchanged,
// or null. Rotating the token per request caused the /admin <-> /admin/login
// loop in production.

import { describe, expect, it, vi } from "vitest"
import type { JWT } from "next-auth/jwt"
import { createJwtCallback, isRevoked, MAX_SESSION_AGE_MS, signInStamp } from "../session-revocation"

const CHANGED_AT = new Date("2026-12-12T10:00:00.000Z")
const LATER = new Date("2026-12-12T11:00:00.000Z")

describe("signInStamp", () => {
  it("is the row's passwordChangedAt in ms, or null when never changed", () => {
    expect(signInStamp({ passwordChangedAt: CHANGED_AT })).toBe(CHANGED_AT.getTime())
    expect(signInStamp({ passwordChangedAt: null })).toBeNull()
  })
})

describe("isRevoked", () => {
  it.each([
    ["never changed, token has null", null, { passwordChangedAt: null }, false],
    ["equal stamps", CHANGED_AT.getTime(), { passwordChangedAt: CHANGED_AT }, false],
    ["token null, database set since", null, { passwordChangedAt: CHANGED_AT }, true],
    ["token older stamp, database newer", CHANGED_AT.getTime(), { passwordChangedAt: LATER }, true],
    ["token newer than database (not equal)", LATER.getTime(), { passwordChangedAt: CHANGED_AT }, true],
    ["old token with no claim, never changed", undefined, { passwordChangedAt: null }, false],
    ["old token with no claim, changed since", undefined, { passwordChangedAt: CHANGED_AT }, true],
    ["non-numeric claim, never changed", "x", { passwordChangedAt: null }, false],
    ["user row missing (deleted)", null, null, true],
  ])("%s", (_label, tokenStamp, row, expected) => {
    // Active user, role unchanged: only the credential stamp decides.
    const current = row && { ...row, active: true, role: "ADMIN" }
    expect(isRevoked({ pwdAt: tokenStamp, role: "ADMIN", loginTime: Date.now() }, current)).toBe(expected)
  })

  // Deactivation or a role change also ends the session. A role that differs
  // in either direction revokes: a demoted admin loses admin at once, and a
  // promoted user signs in again to pick up the new role.
  it.each([
    ["active, same role", { active: true, role: "ADMIN" }, false],
    ["deactivated", { active: false, role: "ADMIN" }, true],
    ["demoted ADMIN -> MEMBER", { active: true, role: "MEMBER" }, true],
    ["promoted to SUPER_ADMIN", { active: true, role: "SUPER_ADMIN" }, true],
    ["deactivated and demoted", { active: false, role: "MEMBER" }, true],
  ])("%s", (_label, state, expected) => {
    const row = { passwordChangedAt: CHANGED_AT, ...state }
    expect(isRevoked({ pwdAt: CHANGED_AT.getTime(), role: "ADMIN", loginTime: Date.now() }, row)).toBe(expected)
  })

  it("revokes a token with no role claim", () => {
    const row = { passwordChangedAt: null, active: true, role: "MEMBER" }
    expect(isRevoked({ pwdAt: null, loginTime: Date.now() }, row)).toBe(true)
  })
})

// Absolute cap: however active, a session ends 7 days after sign-in. The idle
// limit (24 h, src/auth.config.ts) rolls forward on every read; this does not.
describe("isRevoked: 7-day absolute cap", () => {
  const NOW = LATER.getTime()
  const MINUTE = 60_000
  const row = { passwordChangedAt: CHANGED_AT, active: true, role: "ADMIN" }
  const claims = (loginTime: unknown) => ({ pwdAt: CHANGED_AT.getTime(), role: "ADMIN", loginTime })

  it("is 7 days in ms", () => {
    expect(MAX_SESSION_AGE_MS).toBe(604_800_000)
  })

  it("accepts a session signed in 7 days minus 1 minute ago", () => {
    expect(isRevoked(claims(NOW - MAX_SESSION_AGE_MS + MINUTE), row, NOW)).toBe(false)
  })

  it("revokes a session signed in 7 days plus 1 minute ago", () => {
    expect(isRevoked(claims(NOW - MAX_SESSION_AGE_MS - MINUTE), row, NOW)).toBe(true)
  })

  it.each([
    ["missing", undefined],
    ["non-numeric", "2026-12-12"],
  ])("revokes a token whose loginTime is %s", (_label, loginTime) => {
    expect(isRevoked(claims(loginTime), row, NOW)).toBe(true)
  })
})

function token(extra: Partial<JWT> = {}): JWT {
  return {
    sub: "u1",
    email: "a@example.com",
    name: "A B",
    role: "ADMIN",
    loginTime: Date.now() - 60_000,
    sessionId: "s1",
    pwdAt: CHANGED_AT.getTime(),
    ...extra,
  }
}

describe("createJwtCallback at sign-in", () => {
  it("seeds role, loginTime, sessionId and pwdAt and does not read the database", async () => {
    const load = vi.fn()
    const jwt = createJwtCallback({ loadUserStamp: load })
    const t: JWT = { sub: "u1", email: "a@example.com" }

    const out = await jwt({
      token: t,
      user: { id: "u1", role: "MEMBER", pwdAt: CHANGED_AT.getTime() } as never,
    })

    expect(out).toMatchObject({
      role: "MEMBER",
      sessionId: expect.any(String),
      pwdAt: CHANGED_AT.getTime(),
    })
    expect(typeof out?.loginTime).toBe("number")
    expect(load).not.toHaveBeenCalled()
  })

  it("stores pwdAt as null when the user never changed the credential", async () => {
    const jwt = createJwtCallback({ loadUserStamp: vi.fn() })

    const out = await jwt({ token: { sub: "u1" }, user: { id: "u1", role: "ADMIN", pwdAt: null } as never })

    expect(out?.pwdAt).toBeNull()
  })
})

describe("createJwtCallback on a session read", () => {
  it("returns the same object with identical keys and values when the stamps are equal", async () => {
    const jwt = createJwtCallback({ loadUserStamp: async () => ({ passwordChangedAt: CHANGED_AT, active: true, role: "ADMIN" }) })
    const t = token()
    const snapshot = structuredClone(t)

    const out = await jwt({ token: t })

    expect(out).toBe(t)
    expect(Object.keys(out as JWT).sort()).toEqual(Object.keys(snapshot).sort())
    expect(out).toEqual(snapshot)
  })

  it("rejects a sign-in in flight when a reset commits before the next read", async () => {
    // authorize() read the row before the reset: no stamp yet.
    let row = { passwordChangedAt: null as Date | null, active: true, role: "ADMIN" }
    const jwt = createJwtCallback({ loadUserStamp: async () => row })
    const signedIn = await jwt({
      token: { sub: "u1" },
      user: { id: "u1", role: "ADMIN", pwdAt: signInStamp(row) } as never,
    })
    // The reset commits after authorize() but the token's loginTime is newer.
    row = { ...row, passwordChangedAt: new Date(Date.now() - 1_000) }

    expect(await jwt({ token: signedIn as JWT })).toBeNull()
  })

  it("keeps an old token with no pwdAt claim while the credential was never changed", async () => {
    const jwt = createJwtCallback({ loadUserStamp: async () => ({ passwordChangedAt: null, active: true, role: "ADMIN" }) })
    const t = token({ pwdAt: undefined })
    delete t.pwdAt

    expect(await jwt({ token: t })).toBe(t)
  })

  it("rejects an old token with no pwdAt claim once a change is on record", async () => {
    const jwt = createJwtCallback({ loadUserStamp: async () => ({ passwordChangedAt: CHANGED_AT, active: true, role: "ADMIN" }) })
    const t = token()
    delete t.pwdAt

    expect(await jwt({ token: t })).toBeNull()
  })

  it("rejects a token issued before a later change", async () => {
    const load = vi.fn(async () => ({ passwordChangedAt: LATER, active: true, role: "ADMIN" }))
    const jwt = createJwtCallback({ loadUserStamp: load })

    expect(await jwt({ token: token() })).toBeNull()
    expect(load).toHaveBeenCalledWith("u1")
  })

  it("rejects the token when the user was deactivated", async () => {
    const jwt = createJwtCallback({
      loadUserStamp: async () => ({ passwordChangedAt: CHANGED_AT, active: false, role: "ADMIN" }),
    })

    expect(await jwt({ token: token() })).toBeNull()
  })

  it("rejects the token when the user's role changed", async () => {
    const jwt = createJwtCallback({
      loadUserStamp: async () => ({ passwordChangedAt: CHANGED_AT, active: true, role: "MEMBER" }),
    })

    expect(await jwt({ token: token() })).toBeNull()
  })

  it("rejects a token past the 7-day cap without rewriting it", async () => {
    const jwt = createJwtCallback({
      loadUserStamp: async () => ({ passwordChangedAt: CHANGED_AT, active: true, role: "ADMIN" }),
    })
    const t = token({ loginTime: Date.now() - MAX_SESSION_AGE_MS - 60_000 })
    const snapshot = structuredClone(t)

    expect(await jwt({ token: t })).toBeNull()
    expect(t).toEqual(snapshot)
  })

  it("still applies the 7-day cap when the database read throws", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const jwt = createJwtCallback({
      loadUserStamp: async () => {
        throw new Error("P1001: cannot reach database")
      },
    })

    expect(await jwt({ token: token({ loginTime: Date.now() - MAX_SESSION_AGE_MS - 60_000 }) })).toBeNull()
    error.mockRestore()
  })

  it("rejects the token when the user row no longer exists", async () => {
    const jwt = createJwtCallback({ loadUserStamp: async () => null })

    expect(await jwt({ token: token() })).toBeNull()
  })

  it("returns the token, and logs, when the database read throws (fail open)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const jwt = createJwtCallback({
      loadUserStamp: async () => {
        throw new Error("P1001: cannot reach database")
      },
    })
    const t = token()

    expect(await jwt({ token: t })).toBe(t)
    expect(error).toHaveBeenCalledWith("[auth] revocation check failed", expect.anything())
    error.mockRestore()
  })

  it("does not read the database for a token with no subject", async () => {
    const load = vi.fn()
    const jwt = createJwtCallback({ loadUserStamp: load })
    const t = token({ sub: undefined })

    expect(await jwt({ token: t })).toBe(t)
    expect(load).not.toHaveBeenCalled()
  })
})
