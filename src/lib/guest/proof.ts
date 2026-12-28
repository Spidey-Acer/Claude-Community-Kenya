/**
 * Whether an account's address was proven by a link mailed to it.
 * `emailVerified` is not that: accounts were marked verified while no mail was
 * sent. Records that belong to an address are shown on this proof alone.
 */
import { prisma } from "@/lib/prisma"

/**
 * Asks about the signed-in account, never about an address: another account on
 * the same address in another case proves nothing for this one. `email` in
 * lower case.
 */
export async function isAddressProven(userId: string, email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailConfirmedAt: true },
  })
  return Boolean(user?.emailConfirmedAt) && user?.email.toLowerCase() === email
}
