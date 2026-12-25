import { describe, expect, it } from "vitest"
import { communityBody, type CommunityValues } from "../[id]/edit/community-body"

const initial: CommunityValues = {
  title: "A sample tool", shortDescription: "Twenty characters or more here", fullDescription: "Long", url: "https://example.org",
  repoUrl: "", installInstructions: "npm i", tags: "a, b", status: "PENDING", reviewNotes: "note",
}

describe("community edit body", () => {
  it("sends nothing for untouched fields", () => expect(communityBody(initial, initial)).toEqual({}))
  it("sends emptied fields as cleared", () => {
    expect(communityBody({ ...initial, fullDescription: "", url: "", installInstructions: "", reviewNotes: "", tags: "" }, initial)).toEqual({
      fullDescription: null, url: null, installInstructions: null, reviewNotes: "", tags: [],
    })
  })
})
