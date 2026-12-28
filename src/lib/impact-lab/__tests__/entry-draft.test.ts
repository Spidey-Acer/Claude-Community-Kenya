import { expect, it } from "vitest"
import { draftForAccount } from "../entry-draft"

const answers = { projectName: "Diary", story: "mine" }

it("drops a draft typed under another email", () => {
  expect(draftForAccount({ ...answers, email: "other@example.test" }, "amani@example.test")).toEqual({})
})

it("keeps the account's own, however it was typed", () => {
  const draft = { ...answers, email: " Amani@Example.test " }
  expect(draftForAccount(draft, "amani@example.test")).toBe(draft)
})

it("keeps one that names nobody", () => {
  expect(draftForAccount(answers, "amani@example.test")).toBe(answers)
})
