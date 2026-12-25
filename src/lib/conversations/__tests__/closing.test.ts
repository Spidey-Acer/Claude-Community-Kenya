import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ContributionColumns } from "@/components/karibu/conversations/ContributionColumns"
import { isConversationOver } from "@/lib/conversations/closing"

const questions = [
  { key: "one", label: "First question", description: "" },
  { key: "two", label: "Second question", description: "" },
]
const answer = { id: "a", questionKey: "one", body: "An answer", submitterName: "A", county: "Nairobi", featured: false, createdAt: "" }

const columns = (answers: Record<string, (typeof answer)[]>, over: boolean) =>
  renderToStaticMarkup(
    createElement(ContributionColumns, { tableQuestions: questions, contributionsByQuestionKey: answers, over, nextHref: "/events/next" }),
  )

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
})
afterEach(() => vi.useRealTimers())

it("closes 14 days after the event ends, not before", () => {
  const date = new Date("2026-12-01")
  vi.setSystemTime(new Date("2026-12-15T23:59:00+03:00"))
  expect(isConversationOver(date, "2 PM")).toBe(false)
  vi.setSystemTime(new Date("2026-12-16T00:01:00+03:00"))
  expect(isConversationOver(date, "2 PM")).toBe(true)
})

describe("a closed conversation", () => {
  it("hides the questions nobody answered", () => {
    const html = columns({ one: [answer] }, true)
    expect(html).toContain("First question")
    expect(html).not.toContain("Second question")
  })

  it("says so in one line with the next event when nothing was answered", () => {
    const html = columns({}, true)
    expect(html).toContain('href="/events/next"')
    expect(html).not.toContain("First question")
  })

  it("still shows every question while open", () => {
    expect(columns({}, false)).toContain("Second question")
  })
})
