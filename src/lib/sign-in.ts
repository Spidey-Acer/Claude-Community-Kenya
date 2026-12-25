/** The one place a sign-in password is checked. `authorize` in src/auth.ts calls it. */
import bcrypt from "bcryptjs"
import { reserveSignInTry } from "@/lib/sign-in-limit"

/**
 * Compared against when there is no usable account, so that answer takes as
 * long as a wrong password. Cost 12, like every stored hash; no password matches.
 */
export const NO_ACCOUNT_HASH = "$2b$12$/IarBmvxFg5faVU/DMgGYe9HY1l0PlodrYBsnNA7Y3gg5EggZoWLO"

async function findAccount(email: string) {
  const { prisma } = await import("@/lib/prisma")
  // Exact match first (every account created through signup is stored
  // lowercase); case-insensitive fallback for older accounts created by admin
  // or seed with mixed case.
  const exact = await prisma.user.findUnique({ where: { email } })
  if (exact) return exact
  const other = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } })
  // The database may read `_` as a wildcard here. Each spelling would get its
  // own try count, so only the same address in another case is this account.
  return other?.email.toLowerCase() === email ? other : null
}

export type SignInOutcome =
  | { kind: "locked"; minutes: number }
  | { kind: "refused" }
  | { kind: "ok"; user: NonNullable<Awaited<ReturnType<typeof findAccount>>> }

/** `email` must already be lower-case with no whitespace. */
export async function checkSignIn(email: string, password: string, headers: Headers): Promise<SignInOutcome> {
  const attempt = await reserveSignInTry(email, headers)
  if (!attempt.ok) return { kind: "locked", minutes: attempt.minutes }

  const user = await findAccount(email)
  const usable = user?.active ? user : null
  const matches = await bcrypt.compare(password, usable?.passwordHash ?? NO_ACCOUNT_HASH)
  if (!usable || !matches) return { kind: "refused" }

  await attempt.succeeded()
  return { kind: "ok", user: usable }
}
