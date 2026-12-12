import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { ApplicationStatus } from "@/generated/prisma/client"

export const GET = createHandler({
  resource: "volunteers",
  action: "view",
  handler: async ({ request }) => {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") as ApplicationStatus | null
    const page = parseInt(searchParams.get("page") ?? "1")
    const limit = parseInt(searchParams.get("limit") ?? "20")
    const skip = (page - 1) * limit

    const where = status ? { status } : {}

    const [items, total] = await Promise.all([
      prisma.volunteerApplication.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.volunteerApplication.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  },
})
