// @vitest-environment jsdom
import { act, createElement as h } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ConfirmDialog } from "../ConfirmDialog"
import { PageHeader } from "../PageHeader"

vi.mock("@/components/karibu/kit/Clawd", () => ({ Clawd: () => null }))

let root: Root
let box: HTMLElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.body.appendChild(document.createElement("div"))
  root = createRoot(box)
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
})

const escape = () => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })))

describe("focus goes back after Escape", () => {
  it("returns to the overflow button from inside its menu", () => {
    act(() => root.render(h(PageHeader, { title: "Events", more: h("button", { id: "item" }, "Export") })))
    const trigger = box.querySelector<HTMLButtonElement>('[aria-label="More actions"]')!
    act(() => trigger.click())
    box.querySelector<HTMLButtonElement>("#item")!.focus()
    escape()
    expect(box.querySelector("#item")).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it("returns to what opened a dialog", () => {
    const opener = document.body.appendChild(document.createElement("button"))
    opener.focus()
    const dialog = (open: boolean) =>
      h(ConfirmDialog, { open, title: "Delete?", description: "Gone.", confirmLabel: "Delete", onConfirm: () => {}, onCancel: () => act(() => root.render(dialog(false))) })
    act(() => root.render(dialog(true)))
    expect(document.activeElement).not.toBe(opener)
    escape()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})
