// The guide page asks for its guide twice (metadata and page); one read serves both.

import { expect, it, vi } from "vitest"
import { getGuideBySlug } from "@/lib/data"

const read = vi.hoisted(() => vi.fn(async () => null))
vi.mock("@/lib/prisma", () => ({ prisma: { guide: { findFirst: read } } }))
// Outside a server render React's cache() passes through, so stand in one that remembers.
vi.mock("react", async (original) => ({
  ...(await original<object>()),
  cache: (fn: (key: string) => unknown) => {
    const seen = new Map<string, unknown>()
    return (key: string) => (seen.has(key) ? seen.get(key) : seen.set(key, fn(key)).get(key))
  },
}))

it("reads a guide once per visit", async () => {
  await getGuideBySlug("a")
  await getGuideBySlug("a")
  expect(read).toHaveBeenCalledTimes(1)
})
