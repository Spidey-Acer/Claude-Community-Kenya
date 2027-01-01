import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { voteEmail } from "@/lib/email"
import { formatForCohort } from "../event-format"

const finish = (hasProof: boolean) =>
  voteEmail({
    kind: "finish",
    to: "builder@example.com",
    eventName: "Season Finale",
    mark: "2027",
    voteUrl: "https://example.com/vote/test",
    entriesClose: "on Saturday 2 January at 8 PM",
    voteCloses: "on Sunday 3 January at 8 PM",
    hasProof,
  }).html

const steps = (html: string) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1])
const named = (html: string) => steps(html).flatMap((s) => [...s.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]))

describe("the 'add to your entry' email", () => {
  it("gives three steps, for an entry with and without proof", () => {
    expect(steps(finish(false))).toHaveLength(3)
    expect(steps(finish(true))).toHaveLength(3)
    expect(named(finish(false))).toContain("Add to my entry")
    expect(named(finish(true))).toContain("Change my entry")
  })

  it("names only buttons and fields that the pages really show", () => {
    const pages = [
      "src/components/karibu/vote/VoteScreen.tsx",
      "src/components/karibu/entry/ShortEntryForm.tsx",
    ].map((path) => readFileSync(path, "utf8"))
    const labels = formatForCohort("impact-lab-season-finale-2026-12").shortEntry!.proofs.map((proof) => proof.label)
    for (const hasProof of [false, true]) {
      const html = finish(hasProof)
      for (const name of named(html)) {
        const isEmailButton = html.includes(`>${name}</a>`)
        expect(isEmailButton || labels.includes(name) || pages.some((page) => page.includes(name)), name).toBe(true)
      }
    }
  })
})
