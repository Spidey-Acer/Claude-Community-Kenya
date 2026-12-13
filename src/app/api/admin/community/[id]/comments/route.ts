import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { CommunityStatus } from "@/generated/prisma/client"

export const GET = createHandler({
  resource: "community",
  action: "view",
  handler: async ({ request, params }) => {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") as CommunityStatus | null

    const comments = await prisma.communityComment.findMany({
      where: {
        submissionId: params.id,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ success: true, data: comments })
  },
})
