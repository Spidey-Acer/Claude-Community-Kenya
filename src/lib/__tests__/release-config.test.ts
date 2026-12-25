// The app has no Server Action, and next/image loads from our own Supabase
// project only.

import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

describe("server actions", () => {
  it("there is none", () => {
    const actions = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/__tests__|generated/.test(f))
      .filter((f) => /^\s*["']use server["']/m.test(readFileSync(`src/${f}`, "utf8")))
    expect(actions).toEqual([])
  })
})

describe("image hosts", () => {
  it("allows one Supabase host, by its full name", () => {
    const config = readFileSync("next.config.ts", "utf8")
    expect(config).not.toContain("*.supabase.co")
    expect(config).toContain('hostname: "wqjtoljjntwvtxfbyfgw.supabase.co"')
  })
})
