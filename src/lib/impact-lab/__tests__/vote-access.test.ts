import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("next/headers", () => ({ cookies: vi.fn() }))

import { cookies } from "next/headers"
import { readLinkedSession, readVoteSession } from "../vote-access"
import { decodeVoteAccess, encodeVoteAccess, orderForVoter, VOTE_ACCESS_MAX_AGE_SECONDS } from "../vote-access"

const cohort = "test-event-2030-01"
beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret"
})

describe("vote access values", () => {
  const now = Date.parse("2030-01-01T10:00:00Z")
  const key = () => encodeVoteAccess("vote-link", cohort, "person-1", now)

  it("opens as the person it was made for", () => {
    expect(decodeVoteAccess("vote-link", key(), cohort, now)).toBe("person-1")
  })

  it("does not work as the other kind, for another event, or after a week", () => {
    expect(decodeVoteAccess("vote-session", key(), cohort, now)).toBeNull()
    expect(decodeVoteAccess("vote-link", key(), "other-event-2030-01", now)).toBeNull()
    expect(decodeVoteAccess("vote-link", key(), cohort, now + (VOTE_ACCESS_MAX_AGE_SECONDS + 5) * 1000)).toBeNull()
  })

  it("is refused when changed, cut short or missing", () => {
    const [, signature] = key().split(".")
    const forged = Buffer.from(JSON.stringify({ cohort, participantId: "person-2", iat: now / 1000 })).toString("base64url")
    for (const bad of [`${forged}.${signature}`, key().slice(0, -3), forged, "", ".", undefined]) {
      expect(decodeVoteAccess("vote-link", bad, cohort, now)).toBeNull()
    }
  })
})

describe("the voting cookie", () => {
  const holding = (kind: "vote-session" | "vote-session-by-link") =>
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: encodeVoteAccess(kind, cohort, "person-1") }) } as never)

  it("votes however it was made, but only an emailed link may reopen an entry", async () => {
    holding("vote-session-by-link")
    expect([await readVoteSession(cohort), await readLinkedSession(cohort)]).toEqual(["person-1", "person-1"])
    holding("vote-session")
    expect([await readVoteSession(cohort), await readLinkedSession(cohort)]).toEqual(["person-1", null])
  })
})

describe("orderForVoter", () => {
  const ids = Array.from({ length: 40 }, (_, i) => `team-${i}`)
  it("keeps every entry, in the same order each time and another for the next voter", () => {
    const mine = orderForVoter("v1", ids)
    expect([...mine].sort()).toEqual([...ids].sort())
    expect(orderForVoter("v1", [...ids].reverse())).toEqual(mine)
    expect(orderForVoter("v2", ids)).not.toEqual(mine)
  })
})
