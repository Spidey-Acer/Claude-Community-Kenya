import sharp from "sharp"
import { expect, it, vi } from "vitest"
import { CARD_CACHE_CONTROL, cardResponseForSlug } from "@/lib/impact-lab/card-response"

vi.mock("@/lib/impact-lab/result-card-store", () => ({ findResultCardBySlug: async () => ({}) }))
vi.mock("@/lib/impact-lab/result-card", () => ({ cardHonours: () => [{}], parseHonourIndex: () => 0 }))
vi.mock("@/lib/impact-lab/card-render", () => ({
  cardFileName: () => "card.png",
  renderCard: async () =>
    new Response(new Uint8Array(await sharp({ create: { width: 1080, height: 1080, channels: 3, background: "#b85a3e" } }).png().toBuffer())),
}))

const width = async (thumbnail: boolean) => {
  const response = await cardResponseForSlug("signed", "square", { download: false, fallback: false, thumbnail })
  expect(response.headers.get("Cache-Control")).toBe(CARD_CACHE_CONTROL)
  return (await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width
}

it("serves a winner's picture at the size shown, with the same caching", async () => {
  expect(await width(true)).toBe(600)
  expect(await width(false)).toBe(1080)
})
