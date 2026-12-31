import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { CARD_BODY_CLASS, CARD_DISPLAY_CLASS } from "../display-font"
import { isShareCancelled } from "../share-outcome"

const ROOT = process.cwd()
const read = (path: string) => readFileSync(join(ROOT, path), "utf8")

describe("card fonts", () => {
  it("the card is drawn in the site's own faces, read by the two probes", () => {
    expect(CARD_DISPLAY_CLASS).toBe("font-display")
    expect(CARD_BODY_CLASS).toBe("font-inter")
    for (const flow of ["AttendingFlow", "ClothFlow"]) {
      const source = read(`src/components/karibu/attending/${flow}.tsx`)
      expect(source).toMatch(/ref=\{displayProbe\} className=\{`sr-only \$\{CARD_DISPLAY_CLASS\}`\}/)
      expect(source).toMatch(/ref=\{bodyProbe\} className=\{`sr-only \$\{CARD_BODY_CLASS\}`\}/)
    }
  })
})

describe("isShareCancelled", () => {
  it("is true only for an AbortError", () => {
    expect(isShareCancelled(new DOMException("closed", "AbortError"))).toBe(true)
    expect(isShareCancelled({ name: "AbortError" })).toBe(true)
  })

  it("is false for other errors and non-errors", () => {
    expect(isShareCancelled(new DOMException("denied", "NotAllowedError"))).toBe(false)
    expect(isShareCancelled(new Error("boom"))).toBe(false)
    expect(isShareCancelled(null)).toBe(false)
    expect(isShareCancelled("AbortError")).toBe(false)
  })
})
