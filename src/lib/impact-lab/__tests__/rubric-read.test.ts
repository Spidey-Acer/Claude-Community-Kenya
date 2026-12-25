// "No stored rubric" uses the built-in one. A failed read does too for screens,
// but never for a caller that names its database client.

import { beforeEach, describe, expect, it, vi } from "vitest"

const findUnique = vi.hoisted(() => vi.fn())
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabRubric: { findUnique } } }))

import { prisma } from "@/lib/prisma"
import { rubricForCohort } from "../judging"
import { resolveRubric, RubricReadError } from "../rubric-store"

const COHORT = "impact-lab-2026-09"

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("resolveRubric", () => {
  it("uses the built-in rubric when none is stored, strict or not", async () => {
    findUnique.mockResolvedValue(null)
    await expect(resolveRubric(COHORT)).resolves.toEqual(rubricForCohort(COHORT))
    await expect(resolveRubric(COHORT, prisma)).resolves.toEqual(rubricForCohort(COHORT))
  })

  it("falls back on a read error only when no client was named", async () => {
    findUnique.mockRejectedValue(new Error("down"))
    await expect(resolveRubric(COHORT)).resolves.toEqual(rubricForCohort(COHORT))
    await expect(resolveRubric(COHORT, prisma)).rejects.toBeInstanceOf(RubricReadError)
  })
})
