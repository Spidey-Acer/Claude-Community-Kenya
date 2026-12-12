// Integration: the revocation jwt callback inside the real @auth/core request
// handler, against GET /api/auth/session (what useSession() reads on /login).
// A stale token must come back as a null session with the cookie cleared; a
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
      jwt: createJwtCallback({ loadPasswordChangedAt: async () => changedAt }),
    },
  }
}

const CLAIMS = {
  sub: "u1",
  email: "a@example.com",
  name: "A B",
  role: "ADMIN",
  sessionId: "s1",
}

async function readSession(loginTime: number, changedAt: Date | null) {
  const cookie = await encode({ token: { ...CLAIMS, loginTime }, secret: KEY, salt: COOKIE })
  const res = await Auth(
    new Request("http://localhost/api/auth/session", { headers: { cookie: `${COOKIE}=${cookie}` } }),
    config(changedAt),
  )
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`)) ?? ""
  return { body: await res.json(), setCookie }
}

describe("GET /api/auth/session with the revocation callback", () => {
  it("returns a null session and clears the cookie for a token issued before the change", async () => {
    const { body, setCookie } = await readSession(CHANGED_AT.getTime() - 60_000, CHANGED_AT)

    expect(body).toBeNull()
    expect(setCookie).toMatch(new RegExp(`^${COOKIE}=;`))
    expect(setCookie).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })

  it("keeps a valid token's claims exactly", async () => {
    const loginTime = CHANGED_AT.getTime() + 60_000
    const { body, setCookie } = await readSession(loginTime, CHANGED_AT)

    expect(body?.user?.email).toBe(CLAIMS.email)
    const reissued = setCookie.slice(`${COOKIE}=`.length).split(";")[0]
    const payload = await decode({ token: reissued, secret: KEY, salt: COOKIE })
    expect(payload).toMatchObject({ ...CLAIMS, loginTime })
    const STAMPED_BY_ENCODE = new Set(["iat", "exp", "jti"])
    const claimKeys = Object.keys(payload ?? {}).filter((k) => !STAMPED_BY_ENCODE.has(k))
    expect(claimKeys.sort()).toEqual(Object.keys({ ...CLAIMS, loginTime }).sort())
  })
})
