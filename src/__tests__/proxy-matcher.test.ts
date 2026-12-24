import { describe, expect, it, vi } from "vitest"

vi.mock("next-auth", () => ({ default: () => ({ auth: (handler: unknown) => handler }) }))

import { config } from "../proxy"

const matches = (path: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(path))

describe("proxy matcher", () => {
  it.each(["/api/mcp", "/api/search-index"])("stays off %s, so it gets no visitor cookie", (path) => {
    expect(matches(path)).toBe(false)
  })

  it.each(["/", "/events", "/admin", "/dashboard", "/api/stats", "/api/mcp-other", "/api/auth/callback/credentials"])(
    "still covers %s",
    (path) => {
      expect(matches(path)).toBe(true)
    },
  )
})
