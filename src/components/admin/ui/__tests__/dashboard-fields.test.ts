import { describe, expect, it, vi } from "vitest"
import { getWaiting } from "../dashboard-data"

const asked = vi.hoisted(() => [] as { model: string; select?: Record<string, boolean> }[])
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, {
    get: (_t, model: string) => ({
      findMany: async (args: { select?: Record<string, boolean> }) => (asked.push({ model, select: args.select }), []),
    }),
  }),
}))

describe("the waiting list's queries", () => {
  it("names its columns and reads no message body", async () => {
    await getWaiting(() => true, new Date())
    expect(asked).toHaveLength(8)
    for (const { model, select } of asked) {
      expect(select, model).toBeDefined()
      for (const body of ["message", "experience", "abstract", "description", "motivation", "details", "reviewNotes"]) {
        expect(select, model).not.toHaveProperty(body)
      }
    }
  })
})
