/** The HTTP guards both MCP endpoints share: Origin allow-list, body cap and reply shape. */
import { NextResponse, type NextRequest } from "next/server"
import { SITE_CONFIG } from "@/lib/constants"
import type { McpReply } from "./protocol"

const MAX_BODY_BYTES = 64 * 1024
export const ALLOWED_ORIGINS = new Set<string>([SITE_CONFIG.url, "https://claude.ai", "https://claude.com"])

export function respond({ status, body }: McpReply, headers: Record<string, string> = {}) {
  return body === null
    ? new NextResponse(null, { status, headers })
    : NextResponse.json(body, { status, headers })
}

/** The body as text, or `null` once it passes the cap. Content-Length can be absent, so count. */
export async function readCapped(request: NextRequest): Promise<string | null> {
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
