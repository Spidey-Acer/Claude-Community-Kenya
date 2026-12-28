// Leaving sign-in, sign-up and confirmation must load the next page as a whole
// document: the card page's stricter rules (CSP, no analytics) only apply then.

import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { leaveFor } from "../links"

const go = (path: string | null) => {
  const replace = vi.fn()
  leaveFor(path, "/dashboard", { replace })
  return replace.mock.calls
}

describe("leaveFor", () => {
  it.each(["/dashboard/card", "/events/season-finale/attending"])("loads %s as a new document", (path) => {
    expect(go(path)).toEqual([[path]])
  })

  it.each([null, "https://evil.example.test/x", "//evil.example.test", "/login?callbackUrl=%2Flogin", "/signup"])(
    "goes to the default instead of %s",
    (path) => expect(go(path)).toEqual([["/dashboard"]]),
  )
})

describe.each(["login", "signup", "verify-email"])("the %s page", (page) => {
  const source = readFileSync(`src/app/${page}/page.tsx`, "utf8")

  it("leaves by a full load, never the app router", () => {
    expect(source).toContain("leaveFor(")
    expect(source).not.toMatch(/router\.(replace|push)\(|href=\{callback/)
  })
})
