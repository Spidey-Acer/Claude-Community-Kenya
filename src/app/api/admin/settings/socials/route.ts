import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { socialLinksUpdateSchema, SOCIAL_PLATFORM_DB_FIELD, SOCIAL_PLATFORM_KEYS } from "@/lib/social-links-schema"
import { invalidateSocialLinksCache } from "@/lib/social-links"

export const PATCH = createHandler({
  resource: "settings",
  action: "edit",
  schema: socialLinksUpdateSchema,
  handler: async ({ request, user, body }) => {
    const data: Record<string, string | null> = {}
    for (const key of SOCIAL_PLATFORM_KEYS) {
      const value = body[key]
      if (value !== undefined) {
        data[SOCIAL_PLATFORM_DB_FIELD[key]] = value
      }
    }

    try {
      const updated = await prisma.siteSettings.upsert({
        where: { id: "default" },
        update: data,
        create: { id: "default", ...data },
      })

      invalidateSocialLinksCache()

      await logAudit({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "SiteSettings",
        entityId: "default",
        changes: data,
        ...getRequestMetadata(request),
      })

      return NextResponse.json({ success: true, data: updated })
    } catch (error) {
      console.error("[ADMIN_SOCIALS] Failed to update social links:", error)
      return NextResponse.json(
        { success: false, error: "Failed to update social links" },
        { status: 500 }
      )
    }
  },
})
