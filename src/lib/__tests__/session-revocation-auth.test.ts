// Integration: the revocation jwt callback inside the real @auth/core request
// handler, against GET /api/auth/session (what useSession() reads on /login).
// A revoked token must come back as a null session with the cookie cleared; a
// valid one must keep exactly the claims it had. A helper-only check would
// leave this endpoint saying "authenticated" and recreate the
// /login <-> /dashboard loop.

import { describe, expect, it } from "vitest"
import { Auth, type AuthConfig } from "@auth/core"
import { decode, encode } from "@auth/core/jwt"
import { createJwtCallback } from "../session-revocation"

const KEY = "integration-test-key-not-used-anywhere-else-0123456789"
const COOKIE = "authjs.session-token"
const CHANGED_AT = new Date("2026-12-12T10:00:00.000Z")

function config(changedAt: Date | null): AuthConfig {
  return {
    secret: KEY,
    trustHost: true,
    basePath: "/api/auth",
    providers: [],
    session: { strategy: "jwt", maxAge: 24 * 60 * 60 },
    callbacks: {
      jwt: createJwtCallback({
        loadUserStamp: async () => ({ passwordChangedAt: changedAt, active: true, role: "ADMIN" }),
      }),
    },
  }
}

const CLAIMS = {
  sub: "u1",
  email: "a@example.com",
  name: "A B",
  role: "ADMIN",
  sessionId: "s1",
  // Relative to now so the 7-day absolute cap never ages this fixture out.
  loginTime: Date.now() - 60_000,
}

async function readSession(pwdAt: number | null, changedAt: Date | null) {
  const cookie = await encode({ token: { ...CLAIMS, pwdAt }, secret: KEY, salt: COOKIE })
  const res = await Auth(
    new Request("http://localhost/api/auth/session", { headers: { cookie: `${COOKIE}=${cookie}` } }),
    config(changedAt),
  )
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`)) ?? ""
  return { body: await res.json(), setCookie }
}

describe("GET /api/auth/session with the revocation callback", () => {
  it("returns a null session and clears the cookie when the stamp no longer matches", async () => {
    const { body, setCookie } = await readSession(null, CHANGED_AT)

    expect(body).toBeNull()
    expect(setCookie).toMatch(new RegExp(`^${COOKIE}=;`))
    expect(setCookie).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })

  it("keeps a valid token's claims exactly", async () => {
    const pwdAt = CHANGED_AT.getTime()
    const { body, setCookie } = await readSession(pwdAt, CHANGED_AT)

    expect(body?.user?.email).toBe(CLAIMS.email)
    const reissued = setCookie.slice(`${COOKIE}=`.length).split(";")[0]
    const payload = await decode({ token: reissued, secret: KEY, salt: COOKIE })
    expect(payload).toMatchObject({ ...CLAIMS, pwdAt })
    const STAMPED_BY_ENCODE = new Set(["iat", "exp", "jti"])
    const claimKeys = Object.keys(payload ?? {}).filter((k) => !STAMPED_BY_ENCODE.has(k))
    expect(claimKeys.sort()).toEqual(Object.keys({ ...CLAIMS, pwdAt }).sort())
  })
})
