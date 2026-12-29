// loadGuestStatus: who counts as a guest of an event. Made-up people only.

import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn() }, eventGuest: { findUnique: vi.fn() } },
}))

import { prisma } from "@/lib/prisma"
import { hmacEmail } from "@/lib/attending/hmac-email"
import { loadGuestStatus } from "../guest-status"

const EMAIL = "amina@example.test"
const EVENT = "event-finale"

type User = { email: string; active: boolean; emailVerified: boolean; emailConfirmedAt: Date | null }
let user: User | null
/** Rows keyed `eventId:hmac`, like the unique index. */
let guests: Map<string, string>

function list(status: string, email = EMAIL, eventId = EVENT) {
  guests.set(`${eventId}:${hmacEmail(email)}`, status)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("ATTENDING_HMAC_KEY", "k".repeat(64))
  user = { email: EMAIL, active: true, emailVerified: true, emailConfirmedAt: new Date() }
  guests = new Map()
  vi.mocked(prisma.user.findUnique).mockImplementation((async () => user) as never)
  vi.mocked(prisma.eventGuest.findUnique).mockImplementation((async (args: {
    where: { eventId_emailHmac: { eventId: string; emailHmac: string } }
  }) => {
    const { eventId, emailHmac } = args.where.eventId_emailHmac
    const approvalStatus = guests.get(`${eventId}:${emailHmac}`)
    return approvalStatus ? { approvalStatus } : null
  }) as never)
})

describe("loadGuestStatus", () => {
  it("is a guest with a confirmed address that is approved for this event", async () => {
    list("approved")
    expect(await loadGuestStatus("u1", EVENT)).toBe("guest")
  })

  it("asks for confirmation when only emailVerified is set, and never reads the guest list", async () => {
    list("approved")
    user!.emailConfirmedAt = null
    expect(await loadGuestStatus("u1", EVENT)).toBe("confirm-email")
    expect(prisma.eventGuest.findUnique).not.toHaveBeenCalled()
  })

  it.each([
    ["has another approval status", () => list("pending_approval")],
    ["is listed for another event only", () => list("approved", EMAIL, "event-other")],
    ["is not listed", () => list("approved", "baraka@example.test")],
  ])("is not listed when the address %s", async (_name, arrange) => {
    arrange()
    expect(await loadGuestStatus("u1", EVENT)).toBe("not-listed")
  })

  it("matches a stored address in another case", async () => {
    list("approved")
    user!.email = "Amina@Example.test"
    expect(await loadGuestStatus("u1", EVENT)).toBe("guest")
  })

  it.each([
    ["missing", () => (user = null)],
    ["deactivated", () => (user!.active = false)],
  ])("is never a guest when the account is %s", async (_name, arrange) => {
    list("approved")
    arrange()
    expect(await loadGuestStatus("u1", EVENT)).toBe("not-listed")
    expect(prisma.eventGuest.findUnique).not.toHaveBeenCalled()
  })

  it("throws rather than answer when the hash key is missing", async () => {
    vi.stubEnv("ATTENDING_HMAC_KEY", "")
    await expect(loadGuestStatus("u1", EVENT)).rejects.toThrow("ATTENDING_HMAC_KEY")
  })
})
