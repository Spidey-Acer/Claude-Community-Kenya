import { expect, it, vi } from "vitest"
import { getLabs } from "../dashboard-data"

const lab = (cohort: string, status: string) => ({ cohort, name: cohort, status })
vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabEvent: { findMany: async () => [lab("empty-draft", "DRAFT"), lab("filling-draft", "DRAFT"), lab("empty-open", "OPEN")] },
    impactLabParticipant: { groupBy: async () => [{ cohort: "filling-draft", _count: { _all: 2, checkedInAt: 0 } }] },
    impactLabSubmission: { groupBy: async () => [] },
  },
}))

it("leaves out only a draft lab with nobody registered", async () => {
  expect((await getLabs(() => true))!.map((l) => l.cohort)).toEqual(["filling-draft", "empty-open"])
})
