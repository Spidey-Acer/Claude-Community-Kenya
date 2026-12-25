import { NextRequest, NextResponse } from "next/server"
import { PRIVATE_HEADERS, rejectUnlessOpsReader } from "@/lib/ops/admin-guard"
import { getSiteHealth } from "@/lib/ops/site-health"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const rejected = await rejectUnlessOpsReader(request)
  if (rejected) return rejected
  return NextResponse.json({ success: true, data: await getSiteHealth() }, { headers: PRIVATE_HEADERS })
}
