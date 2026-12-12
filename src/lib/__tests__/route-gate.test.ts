// The proxy gate (gateDecision) is DB-free and sees any token that decodes.
// The Node layer (pages, /api/auth/session) additionally drops a token issued
// before a credential change. This file proves the two cannot disagree in a
// way that loops: every redirect chain ends within 3 hops, and a session the
// Node layer accepts is always one the proxy accepts.
//
// The page behaviour below mirrors the real pages:
//  - /admin and /admin/x call requireAdminSession(): no Node session -> /admin/login
//  - /admin/login redirects a Node-valid admin to /admin, else renders the form
//  - /dashboard redirects no Node session to /login?callbackUrl=/dashboard
//  - /login (client) sends an authenticated useSession() to /admin or /dashboard;
//    useSession() reads /api/auth/session, which runs the same Node jwt callback

import { describe, expect, it } from "vitest"
import { gateDecision, type GateSession } from "../route-gate"

type Token = { role: string; stale: boolean } | null

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"])

/** What the proxy sees: any token that decodes, stale or not. */
function proxySession(t: Token): GateSession {
  return t ? { user: { role: t.role } } : null
}

/** What the Node layer sees: null once the credential has changed. */
function nodeSession(t: Token): GateSession {
  return t && !t.stale ? { user: { role: t.role } } : null
}

/** The page's own answer: a redirect target, or null when it renders. */
function page(pathname: string, t: Token): string | null {
  const s = nodeSession(t)
  const role = s?.user?.role
  const isAdmin = !!role && ADMIN_ROLES.has(role)
  if (pathname === "/admin/login") return isAdmin ? "/admin" : null
  if (pathname.startsWith("/admin")) return s ? null : "/admin/login"
  if (pathname === "/dashboard") return s ? null : "/login?callbackUrl=/dashboard"
  if (pathname.startsWith("/login")) return s ? (isAdmin ? "/admin" : "/dashboard") : null
  return null
}

/** Follow redirects from `start` until a page renders; returns the hop count. */
function hops(start: string, t: Token): number {
  let url = start
  for (let n = 0; n <= 10; n++) {
    const pathname = url.split("?")[0]
    const gate = gateDecision(pathname, proxySession(t), "http://localhost")
    const next =
      gate.kind === "redirect" ? gate.location.pathname + gate.location.search : page(pathname, t)
    if (next === null) return n
    url = next
  }
  return Infinity
}

const TOKENS: Array<[string, Token]> = [
  ["no cookie", null],
  ["valid admin", { role: "ADMIN", stale: false }],
  ["stale admin", { role: "ADMIN", stale: true }],
  ["valid member", { role: "MEMBER", stale: false }],
  ["stale member", { role: "MEMBER", stale: true }],
]
const PATHS = ["/admin", "/admin/events", "/admin/login", "/dashboard", "/login"]

describe("redirect chains end in 3 hops or fewer", () => {
  for (const [label, t] of TOKENS) {
    for (const path of PATHS) {
      it(`${label} at ${path}`, () => {
        expect(hops(path, t)).toBeLessThanOrEqual(3)
      })
    }
  }
})

describe("Node-valid implies proxy-valid", () => {
  for (const [label, t] of TOKENS) {
    for (const path of PATHS) {
      it(`${label} at ${path}`, () => {
        // Whatever the gate admits with the Node layer's view of the session,
        // it admits with the proxy's view too: the proxy is never stricter.
        const base = "http://localhost"
        if (gateDecision(path, nodeSession(t), base).kind === "next") {
          expect(gateDecision(path, proxySession(t), base).kind).toBe("next")
        }
      })
    }
  }
})

describe("gateDecision (behaviour moved unchanged from proxy.ts)", () => {
  const url = "http://localhost"

  it("sends a visitor with no session at /admin/x to /admin/login", () => {
    const d = gateDecision("/admin/events", null, url)
    expect(d.kind === "redirect" && d.location.href).toBe("http://localhost/admin/login")
  })

  it("sends a member at /admin to /admin/login", () => {
    expect(gateDecision("/admin", { user: { role: "MEMBER" } }, url).kind).toBe("redirect")
  })

  it("lets an admin role through /admin", () => {
    expect(gateDecision("/admin", { user: { role: "MODERATOR" } }, url).kind).toBe("next")
  })

  it("always lets /admin/login through", () => {
    expect(gateDecision("/admin/login", null, url).kind).toBe("next")
  })

  it("sends a visitor at /dashboard/x to /login with the callbackUrl", () => {
    const d = gateDecision("/dashboard/impact-lab", null, url)
    expect(d.kind === "redirect" && d.location.href).toBe(
      "http://localhost/login?callbackUrl=%2Fdashboard%2Fimpact-lab",
    )
  })

  it("lets any signed-in user into /dashboard", () => {
    expect(gateDecision("/dashboard", { user: { role: "MEMBER" } }, url).kind).toBe("next")
  })

  it("leaves public paths alone", () => {
    expect(gateDecision("/events", null, url).kind).toBe("next")
  })
})
