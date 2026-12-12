// A credential change ends every other session. The jwt callback built by
// createJwtCallback() either returns the SAME token object, unchanged, or
// null (which makes Auth.js clear the cookie). It never adds or rewrites a
// claim on a non-sign-in call: rotating the token per request is what caused
// the /admin <-> /admin/login loop in production.

import { describe, expect, it, vi } from "vitest"
import type { JWT } from "next-auth/jwt"
import { createJwtCallback, isStale } from "../session-revocation"

const CHANGED_AT = new Date("2026-12-12T10:00:00.000Z")
const BEFORE = CHANGED_AT.getTime() - 60_000
const AFTER = CHANGED_AT.getTime() + 60_000

describe("isStale", () => {
  it.each([
    ["never changed, any login", BEFORE, null, false],
    ["never changed, no loginTime", undefined, null, false],
    ["login before the change", BEFORE, CHANGED_AT, true],
    ["login after the change", AFTER, CHANGED_AT, false],
    ["login at the exact change instant", CHANGED_AT.getTime(), CHANGED_AT, false],
    ["no loginTime claim and a change on record", undefined, CHANGED_AT, true],
    ["non-numeric loginTime and a change on record", "yesterday", CHANGED_AT, true],
  ])("%s", (_label, loginTime, changedAt, expected) => {
    expect(isStale(loginTime, changedAt)).toBe(expected)
  })
})

function token(extra: Partial<JWT> = {}): JWT {
  return {
    sub: "u1",
    email: "a@example.com",
    name: "A B",
    role: "ADMIN",
    loginTime: BEFORE,
    sessionId: "s1",
    ...extra,
  }
}

describe("createJwtCallback at sign-in", () => {
  it("seeds role, loginTime and sessionId and does not read the database", async () => {
    const load = vi.fn()
    const jwt = createJwtCallback({ loadPasswordChangedAt: load })
    const t: JWT = { sub: "u1", email: "a@example.com" }

    const out = await jwt({ token: t, user: { id: "u1", role: "MEMBER" } as never })

    expect(out).toMatchObject({ role: "MEMBER", sessionId: expect.any(String) })
    expect(typeof out?.loginTime).toBe("number")
    expect(load).not.toHaveBeenCalled()
  })
})

describe("createJwtCallback on a session read", () => {
  it("returns the same object with identical keys and values for a valid token", async () => {
    const jwt = createJwtCallback({ loadPasswordChangedAt: async () => new Date(BEFORE - 1) })
    const t = token()
    const snapshot = structuredClone(t)

    const out = await jwt({ token: t })

    expect(out).toBe(t)
    expect(Object.keys(out as JWT).sort()).toEqual(Object.keys(snapshot).sort())
    expect(out).toEqual(snapshot)
  })

  it("returns the same object when the password was never changed", async () => {
    const jwt = createJwtCallback({ loadPasswordChangedAt: async () => null })
    const t = token()

    expect(await jwt({ token: t })).toBe(t)
  })

  it("returns null for a token issued before the change", async () => {
    const load = vi.fn(async () => CHANGED_AT)
    const jwt = createJwtCallback({ loadPasswordChangedAt: load })

    expect(await jwt({ token: token() })).toBeNull()
    expect(load).toHaveBeenCalledWith("u1")
  })

  it("returns the token, and logs, when the database read throws (fail open)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const jwt = createJwtCallback({
      loadPasswordChangedAt: async () => {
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
    const jwt = createJwtCallback({ loadPasswordChangedAt: load })
    const t = token({ sub: undefined })

    expect(await jwt({ token: t })).toBe(t)
    expect(load).not.toHaveBeenCalled()
  })
})
