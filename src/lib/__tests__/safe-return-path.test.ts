import { describe, expect, it } from "vitest"
import { safeReturnPath } from "../safe-return-path"

const SITE = "https://www.claudekenya.org"

describe("safeReturnPath refuses anything that could leave the site", () => {
  it.each([
    "/.//evil.com",
    "/..//evil.com",
    "/a/..//evil.com",
    "/%2e//evil.com",
    "/.\\/evil.com",
    "/.\t//evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\\\\evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r\\evil.com",
    "https://evil.com",
    "https://www.claudekenya.org.evil.com/a",
    "https://www.claudekenya.org@evil.com/a",
    "http://www.claudekenya.org/admin",
    `${SITE}//evil.com`,
    `blob:${SITE}/abc`,
    "javascript:alert(1)",
    "java\tscript:alert(1)",
    "data:text/html,x",
    "https://[",
    "//[",
    "",
  ])("refuses %j", (raw) => {
    expect(safeReturnPath(raw, SITE)).toBeNull()
  })

  it.each([null, undefined])("refuses %s", (raw) => {
    expect(safeReturnPath(raw, SITE)).toBeNull()
  })

  it("fails closed when the site origin cannot be parsed", () => {
    expect(safeReturnPath("/.//evil.com", "null")).toBeNull()
  })
})

describe("safeReturnPath keeps addresses on this site", () => {
  it.each([
    ["/admin", "/admin"],
    ["/admin/events?x=1", "/admin/events?x=1"],
    ["/dashboard#a", "/dashboard#a"],
    [`${SITE}/admin/events?x=1#top`, "/admin/events?x=1#top"],
    // Encoded slashes are not separators, so these stay on the site as written.
    ["/%2F%2Fevil.com", "/%2F%2Fevil.com"],
    ["/%5Cevil.com", "/%5Cevil.com"],
  ])("turns %j into %j", (raw, expected) => {
    const result = safeReturnPath(raw, SITE)
    expect(result).toBe(expected)
    expect(new URL(result as string, SITE).origin).toBe(SITE)
  })
})
