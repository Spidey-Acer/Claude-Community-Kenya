import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/service-token", () => ({
  isServiceTokenRequest: vi.fn((val: string | null) => val === "Bearer valid-service-token"),
}))

import {
  generateCsrfToken,
  verifyCsrfToken,
  csrfProtection,
  withCsrfProtection,
} from "@/lib/csrf"

function makeRequest(
  method: string,
  path: string,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: headers ?? {},
  })
}

describe("generateCsrfToken / verifyCsrfToken", () => {
  it("roundtrips: a generated token verifies", () => {
    const token = generateCsrfToken()
    expect(verifyCsrfToken(token)).toBe(true)
  })

  it("rejects a garbage string", () => {
    expect(verifyCsrfToken("not-a-real-token")).toBe(false)
  })

  it("rejects an empty string", () => {
    expect(verifyCsrfToken("")).toBe(false)
  })
})

describe("csrfProtection", () => {
  describe("safe methods pass through", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      it(`${method} returns null`, () => {
        expect(csrfProtection(makeRequest(method, "/api/admin/events"))).toBeNull()
      })
    }
  })

  describe("NextAuth routes are exempted", () => {
    it("POST to /api/auth/callback returns null", () => {
      expect(csrfProtection(makeRequest("POST", "/api/auth/callback"))).toBeNull()
    })

    it("POST to /api/auth/signin returns null", () => {
      expect(csrfProtection(makeRequest("POST", "/api/auth/signin"))).toBeNull()
    })
  })

  describe("service token bypass on /api/admin/*", () => {
    it("valid service token on admin route returns null", () => {
      const req = makeRequest("POST", "/api/admin/events", {
        authorization: "Bearer valid-service-token",
      })
      expect(csrfProtection(req)).toBeNull()
    })

    it("service token on non-admin route does NOT bypass", () => {
      const req = makeRequest("POST", "/api/impact-lab/submission", {
        authorization: "Bearer valid-service-token",
      })
      const result = csrfProtection(req)
      expect(result).not.toBeNull()
      expect(result!.status).toBe(403)
    })
  })

  describe("CSRF header checking", () => {
    it("valid token in x-csrf-token header passes", () => {
      const token = generateCsrfToken()
      const req = makeRequest("POST", "/api/admin/events", {
        "x-csrf-token": token,
      })
      expect(csrfProtection(req)).toBeNull()
    })

    it("valid token in csrf-token header passes", () => {
      const token = generateCsrfToken()
      const req = makeRequest("DELETE", "/api/admin/blog/1", {
        "csrf-token": token,
      })
      expect(csrfProtection(req)).toBeNull()
    })

    it("missing token returns 403", () => {
      const req = makeRequest("POST", "/api/admin/events")
      const result = csrfProtection(req)
      expect(result).not.toBeNull()
      expect(result!.status).toBe(403)
    })

    it("invalid token returns 403 with error body", async () => {
      const req = makeRequest("PUT", "/api/admin/events/1", {
        "x-csrf-token": "bogus",
      })
      const result = csrfProtection(req)!
      expect(result.status).toBe(403)
      const body = await result.json()
      expect(body).toEqual({ success: false, error: "Invalid CSRF token" })
    })
  })

  it("withCsrfProtection is an alias for csrfProtection", () => {
    expect(withCsrfProtection).toBe(csrfProtection)
  })
})
