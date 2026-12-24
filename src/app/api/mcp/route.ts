/** Public, read-only MCP server: https://www.claudekenya.org/api/mcp */
import { NextResponse, type NextRequest } from "next/server"
import { SITE_CONFIG } from "@/lib/constants"
import { ERROR, failure, handleMessage, type McpReply } from "@/lib/mcp/protocol"
import { rateLimit, RateLimits } from "@/lib/rate-limit"

const MAX_BODY_BYTES = 64 * 1024
const ALLOWED_ORIGINS = new Set<string>([SITE_CONFIG.url, "https://claude.ai", "https://claude.com"])

function respond({ status, body }: McpReply, headers: Record<string, string> = {}) {
  return body === null
    ? new NextResponse(null, { status, headers })
    : NextResponse.json(body, { status, headers })
}

/** The body as text, or `null` once it passes the cap. Content-Length can be absent, so count. */
async function readCapped(request: NextRequest): Promise<string | null> {
  const reader = request.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(chunks).toString("utf8")
    size += value.byteLength
    if (size > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
}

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
