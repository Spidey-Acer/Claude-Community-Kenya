/** On a small phone the answer to "Create account" must be brought into view. */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import { revealMessage } from "@/components/karibu/auth-form"

const element = () => ({ focus: vi.fn(), scrollIntoView: vi.fn() })

describe("revealMessage", () => {
  it("focuses the message without a jump, then scrolls to it", () => {
    const el = element()
    revealMessage(el, "start")
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: "start" })
  })
  it("does nothing before the message is on the page", () => {
    expect(() => revealMessage(null, "center")).not.toThrow()
  })
  it("sign-up reveals the success panel and the errors", () => {
    const page = readFileSync(join(process.cwd(), "src/app/signup/page.tsx"), "utf8")
    expect(page).toContain('revealMessage(donePanel.current, "start")')
    expect(page).toContain('revealMessage(errorBox.current, "center")')
  })
})
