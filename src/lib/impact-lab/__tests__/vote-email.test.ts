import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { voteEmail } from "@/lib/email"
import { formatForCohort } from "../event-format"
import { voteMailVersions } from "../vote-mail"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

const mail = (kind: "finish" | "nudge", state: { hasProof: boolean; answered: boolean }) =>
  voteEmail({
    kind,
    to: "builder@example.com",
    eventName: "Season Finale",
    mark: "2027",
    voteUrl: "https://example.com/vote/test",
    entriesClose: "on Saturday 2 January at 8 PM",
    voteCloses: "on Sunday 3 January at 8 PM",
    ...state,
  })
const finish = (hasProof: boolean) => mail("finish", { hasProof, answered: true }).html

const steps = (html: string) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1])
const named = (html: string) => steps(html).flatMap((s) => [...s.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]))

const nudges = voteMailVersions("nudge").map(({ state }) => mail("nudge", state))

/** Every button and field a step names has to be on a page, in those words. */
function expectRealNames(html: string) {
  const pages = ["vote/VoteScreen.tsx", "vote/ShareChoice.tsx", "entry/ShortEntryForm.tsx"].map((file) =>
    readFileSync(`src/components/karibu/${file}`, "utf8")
  )
  const labels = formatForCohort("impact-lab-season-finale-2026-12").shortEntry!.proofs.map((proof) => proof.label)
  for (const name of named(html)) {
    const isEmailButton = html.includes(`>${name}</a>`)
    expect(isEmailButton || labels.includes(name) || pages.some((page) => page.includes(name)), name).toBe(true)
  }
}

describe("the 'add to your entry' email", () => {
  it("gives three steps, for an entry with and without proof", () => {
    expect(steps(finish(false))).toHaveLength(3)
    expect(steps(finish(true))).toHaveLength(3)
    expect(named(finish(false))).toContain("Add to my entry")
    expect(named(finish(true))).toContain("Change my entry")
  })

  it("names only buttons and fields that the pages really show", () => {
    for (const hasProof of [false, true]) expectRealNames(finish(hasProof))
  })
})

describe("the nudge about what is still missing", () => {
  const [hidden, noProof, both] = nudges

  it("asks each builder only for what they have not done", () => {
    expect(named(hidden.html)).toEqual(["Open my page", "Choose who sees it", "Yes, show them", "No, keep them private"])
    expect(named(noProof.html)).toEqual(["Open my page", "Add to my entry", "A video of it working", "A live link", "Save changes"])
    expect(named(both.html)).toEqual([...named(hidden.html), ...named(noProof.html).slice(1)])
    expect(new Set(nudges.map((n) => n.subject)).size).toBe(3)
  })

  it("names real buttons, and leaves no gap or dash in any version", () => {
    for (const { subject, html } of nudges) {
      expectRealNames(html)
      expect(subject + html).not.toMatch(/[\u2013\u2014]|undefined|null|\[[a-z]/i)
      expect(html).toContain("on Saturday 2 January at 8 PM")
    }
  })
})
