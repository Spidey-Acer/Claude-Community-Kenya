/** @vitest-environment jsdom */
import { act, createElement } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, expect, it, vi } from "vitest"
import { SaveStory, SavedStories } from "../SavedStories"

const story = { title: "A workshop", href: "/events/workshop" }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.removeItem("cck-read:/events/workshop")
})

it("saves just a local flag, respects withdrawals on return and lets a reader unsave", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const container = document.createElement("div")
  const root = createRoot(container)
  const render = (stories: typeof story[]) => act(() => root.render(
    createElement("div", null, createElement(SaveStory, story), createElement(SavedStories, { stories })),
  ))
  render([story])
  expect(container.querySelector("details")).toBeNull()
  act(() => container.querySelector("button")!.click())
  expect(localStorage.getItem("cck-read:/events/workshop")).toBe("1")
  expect(container.querySelector("details a")?.textContent).toBe(story.title)
  act(() => root.render(null))
  render([])
  expect(container.querySelector("details")).toBeNull()
  render([story])
  expect(container.querySelector("button")?.getAttribute("aria-pressed")).toBe("true")
  act(() => container.querySelector<HTMLButtonElement>("details button")!.click())
  expect(container.querySelector("details")).toBeNull()
  expect(localStorage.getItem("cck-read:/events/workshop")).toBeNull()
  act(() => root.unmount())
})

it("names the save button by its state and its article", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const container = document.createElement("div")
  const root = createRoot(container)
  act(() => root.render(createElement(SaveStory, story)))
  const button = container.querySelector("button")!
  expect(button.getAttribute("aria-label")).toBe("Save on this device: A workshop")
  act(() => button.click())
  expect(button.getAttribute("aria-label")).toBe("Saved on this device: A workshop")
  act(() => root.unmount())
})

it("does not claim success when the browser blocks storage", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked") })
  const container = document.createElement("div")
  const root = createRoot(container)
  act(() => root.render(createElement(SaveStory, story)))
  act(() => container.querySelector("button")!.click())
  expect(container.textContent).toBe("Storage unavailable")
  act(() => root.unmount())
})
