import { describe, expect, it } from "vitest"
import { refusal, takenAtForSave, toNairobiInput } from "../photo-fields"

describe("date taken", () => {
  const stored = "2026-12-05T11:30:42.000Z"
  const shown = toNairobiInput(stored)
  it("is shown in Nairobi time", () => expect(shown).toBe("2026-12-05T14:30"))
  it("is not sent when untouched, so a save cannot shift it", () => expect(takenAtForSave(shown, shown)).toBeUndefined())
  it("is read back as Nairobi time when changed", () => expect(takenAtForSave("2026-12-05T15:30", shown)).toBe("2026-12-05T12:30:00.000Z"))
  it("is cleared by an empty box", () => expect(takenAtForSave("", shown)).toBeNull())
})

describe("photo upload types", () => {
  it("accepts HEIC with no type from the browser", () => expect(refusal({ name: "IMG_1.HEIC", type: "", size: 10 })).toBeNull())
  it("refuses SVG and oversized files", () => {
    expect(refusal({ name: "a.svg", type: "image/svg+xml", size: 10 })).toContain("Not a JPEG")
    expect(refusal({ name: "a.jpg", type: "image/jpeg", size: 26 * 1024 * 1024 })).toBe("Over 25 MB.")
  })
})
