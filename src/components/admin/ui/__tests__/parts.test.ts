// @vitest-environment jsdom
import { act, createElement as h, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CommandBar } from "../CommandBar"
import { ConfirmDialog } from "../ConfirmDialog"
import { DataTable } from "../DataTable"
import { SaveBar } from "../SaveBar"
import { Tabs } from "../Tabs"

const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/admin" }))
vi.mock("@/components/karibu/kit/Clawd", () => ({ Clawd: () => null }))

let root: Root
let box: HTMLElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.body.appendChild(document.createElement("div"))
  root = createRoot(box)
  push.mockClear()
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
})

const render = (el: ReactElement) => act(() => root.render(el))
const click = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })))
const key = (el: Element, name: string, extra: KeyboardEventInit = {}) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...extra })))
const button = (text: string) => Array.from(box.querySelectorAll("button")).find((b) => b.textContent === text)!

const dashes = () =>
  h(DataTable, {
    label: "d",
    emptyMessage: "none",
    columns: [{ header: "A" }, { header: "B" }, { header: "C" }],
    rows: [{ id: "1", cells: ["Ann", "\u2014", h("span", null, "\u2014")] }],
  })

const table = (extra: object) =>
  h(DataTable, {
    label: "Events",
    columns: [{ header: "Event" }, { header: "City" }],
    rows: [],
    emptyMessage: "No events yet.",
    ...extra,
  })

describe("DataTable", () => {
  it("opens a row from any cell", () => {
    render(table({ rows: [{ id: "1", href: "/admin/events/1", cells: ["Finale", "Nairobi"] }] }))
    click(box.querySelectorAll("td")[1])
    expect(push).toHaveBeenCalledWith("/admin/events/1")
  })
  it("says empty, nothing matches and failed differently", () => {
    render(table({}))
    expect(box.textContent).toContain("No events yet.")
    render(table({ filtered: true }))
    expect(box.textContent).toContain("Nothing matches")
    const onRetry = vi.fn()
    render(table({ error: "Events did not load.", onRetry }))
    expect(box.querySelector('[role="alert"]')?.textContent).toContain("Events did not load.")
    click(button("Try again"))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe("CommandBar", () => {
  const commands = [
    { href: "/admin/events", label: "Events", group: "Programme", icon: "events" as const },
    { href: "/admin/blog", label: "Blog", group: "Content", icon: "blog" as const },
  ]
  it("filters, moves with the arrows and opens with Enter", () => {
    const onClose = vi.fn()
    render(h(CommandBar, { commands, open: true, onClose }))
    const input = box.querySelector("input")!
    expect(document.activeElement).toBe(input)
    key(input, "ArrowDown")
    key(input, "Enter")
    expect(push).toHaveBeenCalledWith("/admin/blog")
    expect(onClose).toHaveBeenCalled()
  })
  it("closes on Escape", () => {
    const onClose = vi.fn()
    render(h(CommandBar, { commands, open: true, onClose }))
    key(box.querySelector("input")!, "Escape")
    expect(onClose).toHaveBeenCalled()
  })
})

describe("ConfirmDialog", () => {
  it("lists what goes with a delete, starts on Cancel and keeps Tab inside", () => {
    render(h(ConfirmDialog, { open: true, title: "Delete event", description: "This removes it.", goesWith: ["12 photos"], confirmLabel: "Delete", danger: true, onConfirm: vi.fn(), onCancel: vi.fn() }))
    expect(box.textContent).toContain("12 photos")
    expect(document.activeElement).toBe(button("Cancel"))
    button("Delete").focus()
    key(button("Delete"), "Tab")
    expect(document.activeElement).toBe(button("Cancel"))
  })
})

describe("SaveBar", () => {
  it("is absent when clean, retries when failed and blocks a second save", () => {
    const onSave = vi.fn()
    render(h(SaveBar, { state: "clean", onSave }))
    expect(box.textContent).toBe("")
    render(h(SaveBar, { state: "failed", detail: "Title is required", onSave }))
    expect(box.textContent).toContain("Not saved: Title is required")
    click(button("Try again"))
    expect(onSave).toHaveBeenCalledOnce()
    render(h(SaveBar, { state: "saving", onSave }))
    expect(button("Save").disabled).toBe(true)
  })
})

describe("Tabs", () => {
  it("moves with the arrow keys", () => {
    render(h(Tabs, { label: "Record", tabs: [{ id: "a", label: "A", panel: "first" }, { id: "b", label: "B", panel: "second" }] }))
    key(box.querySelector('[role="tab"]')!, "ArrowRight")
    expect(box.querySelector('[role="tabpanel"]')?.textContent).toBe("second")
    expect(document.activeElement?.textContent).toBe("B")
  })
})

describe("Tabs that keep a panel", () => {
  it("holds typed work across a switch, and drops the others", () => {
    render(
      h(Tabs, {
        label: "Sections",
        tabs: [
          { id: "a", label: "Form", keep: true, panel: h("input", { id: "kept" }) },
          { id: "b", label: "Feed", panel: h("input", { id: "fresh" }) },
        ],
      }),
    )
    box.querySelector<HTMLInputElement>("#kept")!.value = "typed"
    click(button("Feed"))
    click(button("Form"))
    expect(box.querySelector<HTMLInputElement>("#kept")!.value).toBe("typed")
    expect(box.querySelector("#fresh")).toBeNull()
  })
})

describe("an empty value", () => {
  it("is marked, so a stacked row on a phone can leave it out", () => {
    render(dashes())
    expect(Array.from(box.querySelectorAll("td"), (td) => td.hasAttribute("data-empty"))).toEqual([false, true, true])
  })
})
