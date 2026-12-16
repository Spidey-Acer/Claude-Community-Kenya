import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// A loading.tsx in any ancestor flushes a successful shell before notFound()
// can set the response status. Check the actual route tree, including parents.
describe("public missing-page status (#251)", () => {
  it.each([
    "season/[slug]", "blog/[slug]", "events/[slug]", "events/[slug]/attending",
    "showcase/[slug]", "resources/guides/[slug]", "conversations/[slug]",
    "impact-lab/[cohort]", "impact-lab/results/[slug]",
  ])("keeps the %s lookup outside automatic streaming boundaries", route => {
    const segments = route.split("/")
    for (let depth = 0; depth <= segments.length; depth++) {
      const boundary = join("src/app", ...segments.slice(0, depth), "loading.tsx")
      expect(existsSync(boundary), boundary).toBe(false)
    }
  })
})
