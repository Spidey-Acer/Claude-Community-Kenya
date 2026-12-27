import { NextRequest, NextResponse } from "next/server"
import { PRIVATE_HEADERS, requireOpsReader } from "@/lib/ops/admin-guard"
import { getSiteHealth } from "@/lib/ops/site-health"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const reader = await requireOpsReader(request)
  if (reader.rejected) return reader.rejected
  const data = await getSiteHealth({ migrationNames: reader.role === "SUPER_ADMIN" })
  return NextResponse.json({ success: true, data }, { headers: PRIVATE_HEADERS })
}
