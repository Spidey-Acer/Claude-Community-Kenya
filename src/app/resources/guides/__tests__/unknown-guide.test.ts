// The root layout reads cookies. A guide route Next may render statically then
// answers an unknown slug with 500 (DYNAMIC_SERVER_USAGE) instead of 404.
import { expect, it, vi } from "vitest"
import * as page from "../[slug]/page"

vi.mock("@/lib/data", () => ({ getGuideBySlug: async () => null }))

it("renders guides per request, so an unknown one is a 404", async () => {
  expect(page).toMatchObject({ dynamic: "force-dynamic" })
  expect(page).not.toHaveProperty("generateStaticParams")
  await expect(page.default({ params: Promise.resolve({ slug: "nope" }) })).rejects.toThrow("404")
})
