import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { voteEmail, type VoteEmailKind } from "@/lib/email"
import { formatForCohort } from "../event-format"
import { voteMailVersions } from "../vote-mail"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

const mail = (kind: VoteEmailKind, state = { hasProof: true }) =>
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
const finish = (hasProof: boolean) => mail("finish", { hasProof }).html

const steps = (html: string) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1])
const named = (html: string) => [...html.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1])
const button = (html: string) => html.match(/padding:14px[^>]*>(.*?)<\/a>/)?.[1]
/** What the builder reads, without the footer every email ends with. */
const sentences = (html: string) =>
  [...html.split("Anyone with this link")[0].matchAll(/<(?:p|li|h1)[^>]*>(.*?)<\/(?:p|li|h1)>/g)]
    .flatMap((m) => m[1].replace(/<[^>]+>/g, "").split(/(?<=[.?:])\s+/))
    .filter((sentence) => sentence.split(" ").length > 3)

const [hidden, noLink] = voteMailVersions("nudge").map(({ state }) => mail("nudge", state))
const [invite, reminder, link] = (["invite", "reminder", "link"] as const).map((kind) => mail(kind))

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

describe("the emails after the first one", () => {
  it("asks a builder only for the one thing they have not done", () => {
    expect(named(hidden.html)).toEqual(["Yes, show them", "No, keep them private"])
    expect(named(noLink.html)).toEqual(["Add to my entry", "Show it working", "Save changes"])
  })

  it("says how to send a vote, and asks for nothing else once voting is open", () => {
    expect(named(invite.html)).toEqual(["1st", "2nd", "3rd", "Send my vote"])
    expect(named(reminder.html)).toEqual([])
  })

  it("has one button name before voting and one after", () => {
    expect([finish(true), hidden.html, noLink.html, link.html].map(button)).toEqual(Array(4).fill("Open my entry"))
    expect([invite.html, reminder.html].map(button)).toEqual(["Open my vote", "Open my vote"])
  })

  it("never says a sentence twice to one builder, the offer of help aside", () => {
    for (const inbox of [
      [finish(true), hidden.html, invite.html, reminder.html],
      [finish(false), noLink.html, invite.html, reminder.html],
    ]) {
      const all = inbox.flatMap(sentences).filter((s) => !s.startsWith("If something doesn't work"))
      expect(all.filter((s, i) => all.indexOf(s) !== i)).toEqual([])
    }
  })

  it("names real buttons, and leaves no gap or dash in any of them", () => {
    for (const { subject, html } of [hidden, noLink, invite, reminder, link]) {
      expectRealNames(html)
      expect(subject + html).not.toMatch(/[\u2013\u2014]|undefined|null|\[[a-z]/i)
    }
  })
})
