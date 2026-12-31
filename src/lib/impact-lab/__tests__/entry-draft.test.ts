import { expect, it } from "vitest"
import { draftForAccount, draftOverSaved } from "../entry-draft"

const answers = { projectName: "Diary", story: "mine" }

it("drops a draft typed under another email", () => {
  expect(draftForAccount({ ...answers, email: "other@example.test" }, "amani@example.test")).toEqual({})
})

it("keeps the account's own, however it was typed", () => {
  const draft = { ...answers, email: " Amani@Example.test " }
  expect(draftForAccount(draft, "amani@example.test")).toBe(draft)
})

it("drops one typed before any email was filled in", () => {
  expect(draftForAccount(answers, "amani@example.test")).toEqual({})
})

const saved = { projectName: "Diary", story: "as sent" }
const sentAt = "2026-12-31T17:00:00.000Z"
const typed = (story: string, savedAt: string, email = "amani@example.test") => ({
  projectName: "Diary",
  story,
  email,
  savedAt: String(Date.parse(savedAt)),
})
const open = (draft: Record<string, string>, updatedAt: string | null = sentAt) =>
  draftOverSaved(draft, "amani@example.test", saved, updatedAt)

it("keeps a newer draft over the saved entry when it is opened with a code", () => {
  const result = open(typed("typed later", "2026-12-31T17:05:00Z"))
  expect(result.shown).toBe("draft")
  expect(result.values.story).toBe("typed later")
})

it("shows the saved entry over an older draft, and says so", () => {
  expect(open(typed("typed earlier", "2026-12-31T16:55:00Z"))).toEqual({ values: saved, shown: "saved" })
})

it("has nothing to say when the draft is the same, or belongs to someone else", () => {
  expect(open(typed("as sent", "2026-12-31T17:05:00Z"))).toEqual({ values: saved, shown: null })
  expect(open(typed("theirs", "2026-12-31T17:05:00Z", "other@example.test"))).toEqual({ values: saved, shown: null })
})

it("keeps the draft when nothing was saved yet", () => {
  expect(open(typed("only draft", "2026-12-31T16:00:00Z"), null).shown).toBe("draft")
})
