/**
 * Whether an address was proven by a link mailed to it. `emailVerified` is not
 * that: accounts were marked verified while no mail was sent. Solo events show
 * a person's records on this proof alone.
 */
import { prisma } from "@/lib/prisma"

/** `email` in lower case. */
export async function isAddressProven(email: string): Promise<boolean> {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, emailConfirmedAt: { not: null } },
    select: { email: true },
  })
  // The database may read `_` as a wildcard here, so compare the whole address.
  return user?.email.toLowerCase() === email
}
