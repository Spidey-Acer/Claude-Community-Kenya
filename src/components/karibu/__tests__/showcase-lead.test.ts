import { describe, expect, it } from "vitest"
import { opensWith } from "@/lib/showcase/lead"



const full = "Layout Engine\nDescribe what you need.\n\n📄\nBooklets\nPrint ready."

describe("a showcase lead that only repeats the long text", () => {
  it.each(["Layout Engine Describe what you need. 📄", "Layout Engine Describe what…", full])("is left out: %s", (short) => {
    expect(opensWith(full, short)).toBe(true)
  })

  it.each(["A design tool built in one evening.", ""])("is kept: %s", (short) => {
    expect(opensWith(full, short)).toBe(false)
  })
})
