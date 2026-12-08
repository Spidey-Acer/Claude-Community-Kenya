import { describe, expect, it } from "vitest"
import { dedupeTags, normalizeTag, tagLabel } from "@/lib/blog-tags"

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

  it("keeps version dots in labels", () => {
    expect(tagLabel("Opus 5.5")).toBe("Opus 5.5")
  })

  it("falls back to a title-cased tag when unknown", () => {
    expect(tagLabel("some-new-thing")).toBe("Some New Thing")
  })
})

describe("dedupeTags", () => {
  it("keeps one chip for tags that normalise alike, in first-seen order", () => {
    expect(dedupeTags(["Claude Code", "mcp", "claude-code", " "])).toEqual(["Claude Code", "mcp"])
  })
})
