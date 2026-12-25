import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { PRIVATE_HEADERS, requireOpsReader } from "@/lib/ops/admin-guard"
import { getRecentChanges, MAX_LIMIT } from "@/lib/ops/recent-changes"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

// Postgres takes no NUL byte in text and has no year 0: refuse both here.
const text = (max: number) =>
  z.string().min(1).max(max).refine((value) => !value.includes("\0"))
const day = z.iso.date().refine((value) => value >= "2000")

const querySchema = z.object({
  person: text(100).optional(),
  kind: text(60).optional(),
  from: day.optional(),
  to: day.optional(),
  cursor: text(64).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
})

export async function GET(request: NextRequest) {
  const { rejected } = await requireOpsReader(request)
  if (rejected) return rejected

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid filter" }, { status: 400, headers: PRIVATE_HEADERS })
  }
  // Dates are whole days in Nairobi, both ends included.
  const { from, to, ...rest } = parsed.data
  const data = await getRecentChanges({
    ...rest,
    ...(from ? { from: new Date(`${from}T00:00:00.000+03:00`) } : {}),
    ...(to ? { to: new Date(`${to}T23:59:59.999+03:00`) } : {}),
  })
  return NextResponse.json({ success: true, data }, { headers: PRIVATE_HEADERS })
}
