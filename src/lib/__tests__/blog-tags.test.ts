import { describe, expect, it } from "vitest"
import { normalizeTag, tagLabel } from "@/lib/blog-tags"

describe("normalizeTag", () => {
  it("treats spaced, hyphenated and cased forms as one tag", () => {
    expect(normalizeTag("Claude Code")).toBe(normalizeTag("claude-code"))
    expect(normalizeTag("  Claude   Code ")).toBe("claude-code")
  })
})

describe("tagLabel", () => {
  it("reads display labels from one map", () => {
    expect(tagLabel("claude-code")).toBe("Claude Code")
    expect(tagLabel("AI Safety")).toBe("AI safety")
  })

  it("falls back to a title-cased tag when unknown", () => {
    expect(tagLabel("some-new-thing")).toBe("Some New Thing")
  })
})
