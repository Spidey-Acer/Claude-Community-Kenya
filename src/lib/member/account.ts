/** The signed-in member's own account. Everything private on the home page is matched to this row. */
import { prisma } from "@/lib/prisma";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification";

export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  imageUrl: string | null;
  emailVerified: boolean;
  createdAt: Date;
  role: string;
}

export async function loadAccount(sessionEmail: string): Promise<Account | null> {
  return prisma.user.findUnique({
    where: { email: sessionEmail },
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true,
      imageUrl: true, emailVerified: true, createdAt: true, role: true,
    },
  });
}

/** True when the address still has to be confirmed (never when the site is not asking for it). */
export const needsConfirm = (a: Account) => REQUIRE_EMAIL_VERIFICATION && !a.emailVerified;

/**
 * The address that may claim rows with no user id on them. With verification
 * off, accounts are marked verified without any mail, so nothing is confirmed
 * and only the user id counts.
 */
export const confirmedEmail = (a: Account): string | null =>
  REQUIRE_EMAIL_VERIFICATION && a.emailVerified ? a.email.toLowerCase() : null;

export function missingFromProfile(a: Account): string[] {
  return [!a.imageUrl && "a photo", !a.phone && "a phone number"].filter((v): v is string => Boolean(v));
}
