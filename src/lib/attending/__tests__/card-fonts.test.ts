/**
 * Phones have no Arial or Times, so the browser rejects the site's local()
 * fallback faces. That must not stop a card from being drawn or downloaded.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { loadCardFonts } from "../compose-card"
import { loadClothFonts, type ClothCard } from "../compose-cloth"

const fonts = { display: 'Fraunces, "Fraunces Fallback"', body: 'Inter, "Inter Fallback"' }
const card: ClothCard = { design: "kanga", size: "portrait", name: "Amani Wekesa", line: "31st tunajenga" }

describe.each([
  ["the classic card", () => loadCardFonts(fonts)],
  ["the cloth cards", () => loadClothFonts(fonts, card)],
])("fonts for %s", (_name, load) => {
  afterEach(() => vi.unstubAllGlobals())

  it("still waits for the real faces when a fallback face is refused", async () => {
    let realFacesReady = false
    const ready = new Promise<void>((resolve) => setTimeout(() => { realFacesReady = true; resolve() }, 5))
    vi.stubGlobal("document", { fonts: { load: () => Promise.reject(new DOMException("A network error occurred.", "NetworkError")), ready } })
    await expect(load()).resolves.toBeUndefined()
    expect(realFacesReady).toBe(true)
  })
})
