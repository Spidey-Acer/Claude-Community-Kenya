import { NextResponse } from "next/server"

/** The server's clock, for the New Year countdown: a phone's own clock can be minutes out. */
export const dynamic = "force-dynamic"

export function GET() {
  return NextResponse.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } })
}
