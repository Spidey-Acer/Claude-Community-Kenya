// @vitest-environment jsdom
import { act, createElement as h } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { DecisionBar, type Decision } from "../DecisionBar"
import { ReviewRecord } from "../ReviewRecord"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock("@/lib/csrf-client", () => ({ csrfHeaders: async () => ({}) }))

const decision: Omit<Decision, "listHref"> = {
  id: "j-1", status: "UNDER_REVIEW", api: "/api/admin/applications", mail: "join",
  name: "Sample Person", email: "p@example.test", canApprove: true, nextHref: null,
}

describe("the decision note", () => {
  it("opens empty, so a saved private note is never mailed by Approve", async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const send = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}", { status: 200 }))
    vi.stubGlobal("fetch", send)
    const box = document.body.appendChild(document.createElement("div"))
    const root = createRoot(box)
    const press = async (label: string) => {
      const button = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === label)!
      await act(async () => void button.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    }
    await act(async () => root.render(h(DecisionBar, { ...decision, listHref: "/admin/applications" })))
    expect(box.querySelector("textarea")!.value).toBe("")
    await press("Approve")
    await press("Approve and send")
    expect(JSON.parse(send.mock.calls[0][1].body as string)).toEqual({ status: "APPROVED", reviewNotes: "" })
    act(() => root.unmount())
    vi.unstubAllGlobals()
  })
})

describe("links on a record", () => {
  it("renders only web links from what an applicant typed", () => {
    const html = renderToStaticMarkup(
      h(ReviewRecord, {
        title: "T", back: { href: "/admin/applications", label: "Back" }, facts: [], sections: [], decision,
        links: [["Script", "javascript:alert(1)"], ["Data", "data:text/html,x"], ["Portfolio", "https://example.test/p"]],
      }),
    )
    expect(html).toContain('href="https://example.test/p"')
    expect(html).not.toContain("javascript:")
    expect(html).not.toContain("data:text")
  })
})
