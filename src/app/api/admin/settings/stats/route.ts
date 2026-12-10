import { NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"

const statsUpdateSchema = z.object({
  discordMembers: z.number().int().min(0).optional(),
  whatsappMembers: z.number().int().min(0).optional(),
  linkedinMembers: z.number().int().min(0).optional(),
  eventsHeld: z.number().int().min(0).optional(),
  citiesActive: z.array(z.string().min(1).max(100)).optional(),
  resourceCount: z.number().int().min(0).optional(),
  websiteStatus: z.string().min(1).max(50).optional(),
})

export async function GET() {
  const check = await checkApiPermission("settings", "view")
  if (!check.authorized) return check.response

  try {
    let settings = await prisma.siteSettings.findUnique({
      where: { id: "default" },
    })

    if (!settings) {
      settings = await prisma.siteSettings.create({
        data: {
          id: "default",
          discordMembers: 78,
          whatsappMembers: 96,
          linkedinMembers: 61,
          eventsHeld: 5,
          citiesActive: ["Nairobi", "Mombasa"],
          resourceCount: 33,
          websiteStatus: "live",
        },
      })
    }

    return NextResponse.json({ success: true, data: settings })
  } catch (error) {
    console.error("[ADMIN_STATS] Failed to fetch stats:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch stats" },
      { status: 500 }
    )
  }
}

export const PATCH = createHandler({
  resource: "settings",
  action: "edit",
  schema: statsUpdateSchema,
  handler: async ({ request, user, body }) => {
    try {
      const updated = await prisma.siteSettings.upsert({
        where: { id: "default" },
        update: body,
        create: {
          id: "default",
          discordMembers: body.discordMembers ?? 0,
          whatsappMembers: body.whatsappMembers ?? 0,
          linkedinMembers: body.linkedinMembers ?? 0,
          eventsHeld: body.eventsHeld ?? 0,
          citiesActive: body.citiesActive ?? ["Nairobi", "Mombasa"],
          resourceCount: body.resourceCount ?? 0,
          websiteStatus: body.websiteStatus ?? "live",
        },
      })

      await logAudit({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        action: "UPDATE",
        entity: "SiteSettings",
        entityId: "default",
        changes: body,
        ...getRequestMetadata(request),
      })

      return NextResponse.json({ success: true, data: updated })
    } catch (error) {
      console.error("[ADMIN_STATS] Failed to update stats:", error)
      return NextResponse.json(
        { success: false, error: "Failed to update stats" },
        { status: 500 }
      )
    }
  },
})
