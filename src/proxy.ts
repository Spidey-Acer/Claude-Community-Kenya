import NextAuth from "next-auth"
import { authConfig } from "./auth.config"
import { NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { gateDecision, type GateSession } from "@/lib/route-gate"

const { auth } = NextAuth(authConfig)

const VISITOR_COOKIE = "cck-visitor"
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/**
 * Unified Next.js proxy (middleware).
 *
 * Responsibilities:
 *  1. **Admin protection** — unauthenticated or non-admin requests to /admin/*
 *     (except /admin/login) are redirected to /admin/login. The redirect is
 *     issued from the proxy callback directly rather than via the authorized
 *     callback — relying on authorized alone proved unreliable in production
 *     (the wrapper let unauthenticated requests fall through with 200).
 *  2. **Dashboard protection** — unauthenticated /dashboard/* requests are
 *     redirected to /login with a callbackUrl so the user lands back.
 *  3. **Visitor cookie** — sets a `cck-visitor` UUID cookie on the first visit
 *     so the Karibu onboarding flow can link anonymous sessions across page
 *     loads before the user signs up. httpOnly, SameSite=lax, 1-year TTL.
 */
/**
 * NextAuth's credentials sign-in endpoint. NextAuth owns this route, so there
 * is no route handler of ours to wrap — the proxy is the only place we can put
 * a throttle in front of it.
 */
const LOGIN_ENDPOINT = "/api/auth/callback/credentials"

export const proxy = auth(async (req) => {
  const { nextUrl } = req
  const pathname = nextUrl.pathname
  const session = req.auth

  // Login throttle. Without this, sign-in is completely unthrottled: an
  // attacker can brute-force an admin password at whatever rate bcrypt allows,
  // with no lockout and no logging. RateLimits.LOGIN existed but was never
  // wired to anything (audit, 2026-07-20).
  //
  // Keyed on client IP, so it slows an attacker without letting one attacker
  // lock a legitimate admin out of their own account.
  if (pathname === LOGIN_ENDPOINT && req.method === "POST") {
    const result = await rateLimit(req, RateLimits.LOGIN)
    if (!result.success) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again later." },
        { status: 429, headers: result.headers },
      )
    }
  }

  // Admin and dashboard gates — block before the page's server code runs.
  // The decision lives in src/lib/route-gate.ts so its redirect chains are
  // tested against the Node layer's stricter session check.
  const gate = gateDecision(pathname, session as GateSession, nextUrl)
  if (gate.kind === "redirect") {
    return NextResponse.redirect(gate.location)
  }

  // Visitor cookie — seed for anonymous Karibu attribution.
  const res = NextResponse.next()
  if (!req.cookies.get(VISITOR_COOKIE)) {
    res.cookies.set(VISITOR_COOKIE, randomUUID(), {
      maxAge: ONE_YEAR_SECONDS,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    })
  }
  return res
})

export const config = {
  // `api/mcp` and `api/search-index` are public data endpoints: no visitor cookie.
  // `api/connector` checks its own key and is never called by a browser visitor.
  // `api/auth` stays excluded so NextAuth's own session/csrf/provider endpoints
  // never round-trip through this proxy — with one deliberate exception, the
  // credentials callback, which needs the login throttle above. The negative
  // lookahead exempts that single path from the exclusion.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images|api/mcp(?:/|$)|api/connector(?:/|$)|api/search-index(?:/|$)|api/auth(?!/callback/credentials)).*)",
  ],
}
