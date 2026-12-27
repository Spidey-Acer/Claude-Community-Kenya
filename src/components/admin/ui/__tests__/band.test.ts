// @vitest-environment jsdom
import { act, createElement as h, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Band, BandItem } from "../Band"
import { sparse } from "../band-math"

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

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
const render = (el: ReactElement) => act(() => root.render(el))

const item = (title: string, extra: object = {}) => h(BandItem, { key: title, title, ...extra }, h("i", null, `${title} chart`))

describe("sparse", () => {
  it("says so for none and for one, and nothing for more", () => {
    expect(sparse(0, "post", "posts")).toBe("No posts yet.")
    expect(sparse(1, "post", "posts")).toBe("1 post so far, too few to chart.")
    expect(sparse(2, "post", "posts")).toBeNull()
  })
})

describe("Band", () => {
  it("holds at most three instruments in a named, focusable row", () => {
    render(h(Band, { label: "Blog at a glance", children: ["a", "b", "c", "d"].map((t) => item(t)) }))
    const band = box.querySelector(".adm-band")!
    expect(band.getAttribute("aria-label")).toBe("Blog at a glance")
    expect(band.getAttribute("tabindex")).toBe("0")
    expect(band.querySelectorAll("section")).toHaveLength(3)
  })
  it("leaves out what a role may not see, and the whole row when nothing is left", () => {
    render(h(Band, { label: "x", children: [false, null] }))
    expect(box.innerHTML).toBe("")
  })
  it("shows a sentence instead of a chart when there is too little", () => {
    render(h(Band, { label: "x", children: item("By city", { sparse: "No events yet." }) }))
    expect(box.textContent).toContain("No events yet.")
    expect(box.textContent).not.toContain("By city chart")
  })
  it("says which instrument did not load", () => {
    render(h(Band, { label: "x", children: [item("By city", { failed: "The city counts" }), item("By kind")] }))
    expect(box.textContent).toContain("The city counts")
    expect(box.textContent).not.toContain("By city chart")
    expect(box.textContent).toContain("By kind chart")
  })
})
