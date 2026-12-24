/** @vitest-environment jsdom */
import { act, createElement } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PhotoFlag } from "../PhotoFlag"

vi.mock("../kit/SiteImage", () => ({ SiteImage: () => null }))

const container = document.createElement("div")
let root: ReturnType<typeof createRoot>
let intersect: (entries: { isIntersecting: boolean }[]) => void
const frame = () => container.querySelector("[data-motion]")!
const button = () => container.querySelector("button")!

function render(reduced: boolean) {
  const media = new EventTarget()
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    matches: reduced && query === "(prefers-reduced-motion: reduce)",
    addEventListener: media.addEventListener.bind(media), removeEventListener: media.removeEventListener.bind(media),
  })))
  act(() => root.render(createElement(PhotoFlag, { photos: ["a", "b", "c", "d"], label: "Workshops" })))
  intersect([{ isIntersecting: true }])
  return (next: boolean) => act(() => {
    reduced = next
    media.dispatchEvent(new Event("change"))
  })
}

describe("hero motion", () => {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: typeof intersect) { intersect = callback }
      observe() {}
      disconnect() {}
    })
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  it("starts still under reduced motion, with explicit play and pause", () => {
    render(true)
    expect(frame().getAttribute("data-motion")).toBe("paused")
    expect(button().textContent).toBe("Play photos")
    act(() => button().click())
    expect(frame().getAttribute("data-motion")).toBe("playing")
    act(() => button().click())
    expect(frame().getAttribute("data-motion")).toBe("paused")
  })
  it("honours a new motion preference even after manual playback", () => {
    const changePreference = render(false)
    act(() => button().click())
    act(() => button().click())
    changePreference(true)
    expect(button().textContent).toBe("Play photos")
    act(() => button().click())
    changePreference(false)
    expect(button().textContent).toBe("Pause photos")
    changePreference(true)
    expect(frame().getAttribute("data-motion")).toBe("paused")
  })
  it("starts still on a metered connection when the browser asks to save data", () => {
    vi.stubGlobal("navigator", { connection: { saveData: true } })
    render(false)
    expect(button().textContent).toBe("Play photos")
  })
  it("suspends off screen and in a hidden tab without losing the reader's choice", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false)
    render(false)
    expect(button().textContent).toBe("Pause photos")
    expect(frame().hasAttribute("data-visible")).toBe(true)
    intersect([{ isIntersecting: false }])
    expect(frame().hasAttribute("data-visible")).toBe(false)
    hidden.mockReturnValue(true)
    intersect([{ isIntersecting: true }])
    expect(frame().hasAttribute("data-visible")).toBe(false)
    act(() => button().click())
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event("visibilitychange"))
    expect(frame().hasAttribute("data-visible")).toBe(true)
    expect(frame().getAttribute("data-motion")).toBe("paused")
  })
})
