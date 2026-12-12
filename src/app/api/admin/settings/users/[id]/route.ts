import { NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"

const updateUserSchema = z.object({
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"]).optional(),
  active: z.boolean().optional(),
  resetPassword: z.string().min(8).optional(),
})

export const PATCH = createHandler({
  resource: "users",
  action: "edit",
  schema: updateUserSchema,
  handler: async ({ request, user, params, body }) => {
    try {
      const target = await prisma.user.findUnique({
        where: { id: params.id },
        select: { id: true, email: true, role: true, active: true },
      })
      if (!target) {
        return NextResponse.json(
          { success: false, error: "User not found" },
          { status: 404 }
        )
      }

      if (target.id === user.id && body.role && body.role !== "SUPER_ADMIN") {
        return NextResponse.json(
          { success: false, error: "You cannot change your own role" },
          { status: 400 }
        )
      }

      if (target.id === user.id && body.active === false) {
        return NextResponse.json(
          { success: false, error: "You cannot deactivate your own account" },
          { status: 400 }
        )
      }

      const updateData: Record<string, unknown> = {}
      const changes: Record<string, unknown> = {}

      if (body.role !== undefined) {
        updateData.role = body.role
        changes.role = { from: target.role, to: body.role }
      }
      if (body.active !== undefined) {
        updateData.active = body.active
        changes.active = { from: target.active, to: body.active }
      }
      if (body.resetPassword) {
        updateData.passwordHash = await bcrypt.hash(body.resetPassword, 12)
        // Ends the user's existing sessions (src/lib/session-revocation.ts).
        updateData.passwordChangedAt = new Date()
        changes.password = "Reset by admin"
      }

      const updated = await prisma.user.update({
        where: { id: params.id },
        data: updateData,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          active: true,
          lastLogin: true,
          createdAt: true,
        },
      })

      await logAudit({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "User",
        entityId: params.id,
        changes,
        ...getRequestMetadata(request),
      })

      return NextResponse.json({ success: true, data: updated })
    } catch (error) {
      console.error("[update-user] Error:", error)
      return NextResponse.json(
        { success: false, error: "Failed to update user" },
        { status: 500 }
      )
    }
  },
})
