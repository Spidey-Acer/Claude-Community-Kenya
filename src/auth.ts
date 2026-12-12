import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { cache } from "react"
import { authConfig } from "./auth.config"
import { createJwtCallback, signInStamp, type UserStamp } from "@/lib/session-revocation"

async function getPrisma() {
  const { prisma } = await import("@/lib/prisma")
  return prisma
}

/**
 * One primary-key read per user per request (React cache() dedupes the
 * repeated auth() calls a page and its layout make). Deliberately no cache
 * across requests: two instances disagreeing about a session could loop.
 */
const loadUserStamp = cache(async (userId: string): Promise<UserStamp> => {
  const prisma = await getPrisma()
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordChangedAt: true, active: true, role: true },
  })
  return row ? { passwordChangedAt: row.passwordChangedAt, active: row.active, role: row.role } : null
})

// The session strategy and the 24-hour maxAge live in authConfig, so the proxy
// (src/proxy.ts) re-encodes cookies with the same lifetime as this instance.
export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        try {
          // Normalise the email exactly as signup and forgot-password store it
          // (sanitizeEmail: lowercase, no whitespace). Without this, a phone
          // keyboard's "John@gmail.com" never matched the stored
          // "john@gmail.com": new accounts bounced straight to /login and a
          // password reset could not help (incident 2026-11-28).
          const parsedCredentials = z
            .object({
              email: z.preprocess(
                (v) => (typeof v === "string" ? v.toLowerCase().replace(/\s/g, "") : v),
                z.string().email()
              ),
              password: z.string().min(6),
            })
            .safeParse(credentials)

          if (!parsedCredentials.success) {
            console.error("[auth] Invalid credentials format")
            return null
          }

          const { email, password } = parsedCredentials.data

          const prisma = await getPrisma()
          // Exact match first (every account created through signup is stored
          // lowercase); case-insensitive fallback for older accounts created
          // by admin or seed with mixed case.
          const user =
            (await prisma.user.findUnique({ where: { email } })) ??
            (await prisma.user.findFirst({
              where: { email: { equals: email, mode: "insensitive" } },
            }))

          if (!user || !user.active) return null

          const passwordMatch = await bcrypt.compare(password, user.passwordHash)

          if (!passwordMatch) return null

          // Update last login (non-blocking)
          prisma.user.update({
            where: { id: user.id },
            data: { lastLogin: new Date() },
          }).catch(console.error)

          return {
            id: user.id,
            email: user.email,
            name: `${user.firstName} ${user.lastName}`,
            role: user.role,
            // From the same row as the hash just verified, so a reset that
            // commits while bcrypt runs leaves this sign-in with a stale
            // stamp and the session ends on its next read.
            pwdAt: signInStamp(user),
          }
        } catch (error) {
          console.error("[auth] Authorize error:", error)
          return null
        }
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // Seeds the token at sign-in only. On later calls it returns the SAME token
    // unchanged, or null when its pwdAt no longer matches the user's row. It
    // never mutates the token: rotating the JWT on every navigation made the
    // proxy and the Node page layer read different session states, which
    // produced an /admin ↔ /admin/login redirect loop in production. The
    // proxy stays DB-free; see src/lib/session-revocation.ts and route-gate.ts.
    jwt: createJwtCallback({ loadUserStamp }),
    async session({ session, token }) {
      if (session.user && typeof token.role === "string") {
        const u = session.user as {
          role?: string
          id?: string
          sessionId?: string
          loginTime?: number
        }
        u.role = token.role
        u.id = token.sub || ""
        u.sessionId = (token.sessionId as string) || ""
        u.loginTime = (token.loginTime as number) || Date.now()
      }
      return session
    },
  },
})
