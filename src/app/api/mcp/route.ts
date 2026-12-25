/** Public, read-only MCP server: https://www.claudekenya.org/api/mcp */
import { NextResponse, type NextRequest } from "next/server"
import { ALLOWED_ORIGINS, readCapped, respond } from "@/lib/mcp/http"
import { ERROR, failure, handleMessage } from "@/lib/mcp/protocol"
import { rateLimit, RateLimits } from "@/lib/rate-limit"

export async function POST(request: NextRequest) {
  const limit = await rateLimit(request, RateLimits.MCP)
  if (!limit.success) {
    return respond(failure(429, null, ERROR.invalidRequest, "Too many requests. Try again in a minute."), limit.headers)
  }
  const origin = request.headers.get("origin")
  if (origin !== null && !ALLOWED_ORIGINS.has(origin)) {
    return respond(failure(403, null, ERROR.invalidRequest, "Origin not allowed"))
  }
  try {
    const text = await readCapped(request)
    if (text === null) return respond(failure(413, null, ERROR.invalidRequest, "The request is larger than 64 KB"))
    return respond(await handleMessage(request.headers, text), limit.headers)
  } catch (error) {
    console.error("[MCP] Request failed:", error)
    return respond(failure(500, null, -32603, "The server could not handle that request"))
  }
}

const notAllowed = () => new NextResponse(null, { status: 405, headers: { Allow: "POST" } })

export async function GET() {
  return notAllowed()
}

export async function DELETE() {
  return notAllowed()
}
