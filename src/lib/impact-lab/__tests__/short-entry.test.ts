import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { formatForCohort, SEASON_FINALE_COHORT, type ShortEntryFormat } from "../event-format"
import { entrySchema, entryState, fieldErrors, identitySchema, retryWhenBusy } from "../short-entry"

const schema = entrySchema(formatForCohort(SEASON_FINALE_COHORT).shortEntry as ShortEntryFormat)
const good = { projectName: "Shamba diary", story: "I forget.", fix: "It reminds me.", workflow: "I asked.", works: "The list." }

describe("entrySchema", () => {
  it("accepts an entry with no links, and tells an emptied link from one not sent", () => {
    expect(schema.parse(good)).toEqual(good)
    expect(schema.parse({ ...good, video: " ", link: "" })).toEqual({ ...good, video: null, link: null })
  })

  it("names every field that needs an answer", () => {
    const result = schema.safeParse({ projectName: " ", story: "  ", fix: "", works: "x", workflow: "x" })
    expect(result.success).toBe(false)
    expect(Object.keys(fieldErrors(result.error!)).sort()).toEqual(["fix", "projectName", "story"])
  })

  it("holds each answer to its own limit", () => {
    expect(schema.safeParse({ ...good, story: "x".repeat(400) }).success).toBe(true)
    expect(fieldErrors(schema.safeParse({ ...good, works: "x".repeat(201) }).error!)).toHaveProperty("works")
  })

  it("completes a bare address and refuses a script link", () => {
    expect(schema.parse({ ...good, link: "example.com/demo" }).link).toBe("https://example.com/demo")
    expect(fieldErrors(schema.safeParse({ ...good, link: "javascript:alert(1)" }).error!)).toHaveProperty("link")
  })
})

describe("identitySchema", () => {
  it("tidies the email", () => {
    expect(identitySchema.parse({ name: " Test Builder ", email: " A@Example.com " })).toEqual({
      name: "Test Builder",
      email: "a@example.com",
    })
  })

  it("refuses a missing name or a bad email", () => {
    expect(Object.keys(fieldErrors(identitySchema.safeParse({ name: "", email: "nope" }).error!)).sort()).toEqual(["email", "name"])
  })
})

describe("entryState", () => {
  const now = new Date("2026-12-31T18:00:00Z")
  const before = new Date("2026-12-31T17:59:00Z")
  it.each([
    ["DRAFT", null, "not_open"],
    ["LIVE", null, "open"],
    ["LIVE", before, "closed"],
    ["CLOSED", null, "closed"],
    ["ARCHIVED", null, "closed"],
  ] as const)("%s closing at %s is %s", (status, closeAt, expected) => {
    expect(entryState({ status }, closeAt, now)).toBe(expected)
  })

  const after = new Date("2026-12-31T18:01:00Z")
  it.each([
    ["LIVE", null, after, "not_open"],
    ["LIVE", null, now, "open"],
    ["LIVE", null, before, "open"],
    ["LIVE", before, after, "closed"],
    ["CLOSED", null, after, "closed"],
  ] as const)("%s closing at %s and opening at %s is %s", (status, closeAt, openAt, expected) => {
    expect(entryState({ status }, closeAt, now, openAt)).toBe(expected)
  })
})

describe("retryWhenBusy", () => {
  it("tries again when the database was only busy", async () => {
    const work = vi.fn().mockRejectedValueOnce({ code: "P2028" }).mockResolvedValue("saved")
    await expect(retryWhenBusy(work)).resolves.toBe("saved")
    expect(work).toHaveBeenCalledTimes(2)
  })

  it("tries again after a deadlock", async () => {
    const deadlock = { code: "P2010", message: "Raw query failed. Code: `40P01`. Message: `deadlock detected`" }
    const work = vi.fn().mockRejectedValueOnce(deadlock).mockResolvedValue("saved")
    await expect(retryWhenBusy(work)).resolves.toBe("saved")
  })

  it("does not hide a real fault, and gives up in the end", async () => {
    const broken = vi.fn().mockRejectedValue({ code: "P2002" })
    await expect(retryWhenBusy(broken)).rejects.toEqual({ code: "P2002" })
    expect(broken).toHaveBeenCalledTimes(1)
    const busy = vi.fn().mockRejectedValue({ code: "P2034" })
    await expect(retryWhenBusy(busy, 2)).rejects.toEqual({ code: "P2034" })
    expect(busy).toHaveBeenCalledTimes(2)
  })
})
