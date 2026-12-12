import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { zodSanitizeString, zodSanitizeEmail } from "@/lib/input-sanitization"

const createUserSchema = z.object({
  firstName: z.string().min(1).max(100).transform(zodSanitizeString),
  lastName: z.string().min(1).max(100).transform(zodSanitizeString),
  email: z.string().email().transform(zodSanitizeEmail),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ADMIN", "MODERATOR", "MEMBER"]),
})

export const POST = createHandler({
  resource: "users",
  action: "create",
  schema: createUserSchema,
  handler: async ({ request, user, body }) => {
    try {
      const existing = await prisma.user.findUnique({ where: { email: body.email } })
      if (existing) {
        return NextResponse.json(
          { success: false, error: "A user with this email already exists" },
          { status: 409 }
        )
      }

      const passwordHash = await bcrypt.hash(body.password, 12)
      const created = await prisma.user.create({
        data: {
          firstName: body.firstName,
          lastName: body.lastName,
          email: body.email,
          passwordHash,
          role: body.role,
          active: true,
          emailVerified: true,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          active: true,
          createdAt: true,
        },
      })

      await logAudit({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "CREATE",
        entity: "User",
        entityId: created.id,
        changes: { firstName: body.firstName, lastName: body.lastName, email: body.email, role: body.role },
        ...getRequestMetadata(request),
      })

      return NextResponse.json({ success: true, data: created })
    } catch (error) {
      console.error("[create-user] Error:", error)
      return NextResponse.json(
        { success: false, error: "Failed to create user" },
        { status: 500 }
      )
    }
  },
})
