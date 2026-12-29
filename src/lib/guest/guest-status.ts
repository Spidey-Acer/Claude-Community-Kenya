/**
 * Whether the signed-in account is a guest of an event. The one place that
 * question is answered: pass the session's user id, never an address.
 *
 * The guest list is read only after the address is proven (emailConfirmedAt),
 * so an account opened with someone else's email learns nothing about it.
 * `emailVerified` is not proof: it was set without a mail while verification
 * was off.
 */
import { prisma } from "@/lib/prisma"
import { hmacEmail } from "@/lib/attending/hmac-email"
import { APPROVED_STATUS } from "@/lib/attending/parse-guest-csv"

export type GuestStatus = "confirm-email" | "guest" | "not-listed"

/** A missing or deactivated account is "not-listed". Throws without ATTENDING_HMAC_KEY. */
export async function loadGuestStatus(userId: string, eventId: string): Promise<GuestStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, active: true, emailConfirmedAt: true },
  })
  if (!user?.active) return "not-listed"
  if (!user.emailConfirmedAt) return "confirm-email"

  const guest = await prisma.eventGuest.findUnique({
    where: { eventId_emailHmac: { eventId, emailHmac: hmacEmail(user.email) } },
    select: { approvalStatus: true },
  })
  return guest?.approvalStatus === APPROVED_STATUS ? "guest" : "not-listed"
}
