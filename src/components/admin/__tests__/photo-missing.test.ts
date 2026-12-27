import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { Photo } from "@/components/admin/content/Photo"

// The load error happens in a browser; stand in the state it leaves behind.
const state = vi.hoisted(() => ({ broken: null as string | null }))
vi.mock("react", async (original) => ({ ...(await original<object>()), useState: () => [state.broken, () => {}] }))

const markup = (src: string) => renderToStaticMarkup(createElement(Photo, { src, alt: "" }))

describe("an admin picture", () => {
  it("says Picture not found when its file does not load", () => {
    state.broken = "/gone.jpg"
    expect(markup("/gone.jpg")).toContain("Picture not found")
  })

  it("is only a picture while it loads", () => {
    state.broken = null
    expect(markup("/slow.jpg")).toContain("<img")
    expect(markup("/slow.jpg")).not.toContain("Picture not found")
  })
})
