/**
 * Connector proof: https://www.claudekenya.org/api/connector
 * Absent (404) unless both CONNECTOR_PROOF_* variables are set. See `@/lib/connector/proof`.
 */
import { NextResponse, type NextRequest } from "next/server"
import { checkKey, knownMethod, logCall, readProof, whoamiServer, type KeyState } from "@/lib/connector/proof"
import { ALLOWED_ORIGINS, readCapped, respond } from "@/lib/mcp/http"
import { ERROR, failure, handleMessage } from "@/lib/mcp/protocol"
import { rateLimit, RateLimits } from "@/lib/rate-limit"

const NO_STORE = { "Cache-Control": "no-store" }

async function handle(request: NextRequest) {
  const proof = readProof()
  if (!proof) return new NextResponse(null, { status: 404 })

  const agent = request.headers.get("user-agent")
  let auth: KeyState = "absent"
  let method = "-"
  const answer = (response: NextResponse) => {
    logCall(response.status, auth, agent, method)
    return response
  }
  const bare = (status: number, headers: Record<string, string> = {}) =>
    answer(new NextResponse(null, { status, headers: { ...NO_STORE, ...headers } }))

  try {
    // The key first: it decides which limit the call counts against, so a
    // stranger's calls can never use up the real caller's.
    auth = checkKey(request.headers.get("authorization"), proof)
    const origin = request.headers.get("origin")
    const originAllowed = origin === null || ALLOWED_ORIGINS.has(origin)
    const limit = await rateLimit(
      request,
      auth === "ok" && originAllowed
        ? { ...RateLimits.CONNECTOR, identifier: () => "key" } // one key, so one count
        : RateLimits.CONNECTOR_REFUSED, // per address
    )
    const headers = { ...limit.headers, ...NO_STORE }
    if (!limit.success) {
      return answer(respond(failure(429, null, ERROR.invalidRequest, "Too many requests. Try again in a minute."), headers))
    }
    if (!originAllowed) {
      return answer(respond(failure(403, null, ERROR.invalidRequest, "Origin not allowed"), NO_STORE))
    }
    // No detail and no WWW-Authenticate: there is no sign-in to discover.
    if (auth !== "ok") return bare(401)
    if (request.method !== "POST") return bare(405, { Allow: "POST" })

    const text = await readCapped(request)
    if (text === null) {
      return answer(respond(failure(413, null, ERROR.invalidRequest, "The request is larger than 64 KB"), NO_STORE))
    }
    method = knownMethod(text)
    return answer(respond(await handleMessage(request.headers, text, whoamiServer(proof.name)), headers))
  } catch (error) {
    // The error's kind only: its text could quote the request.
    console.error("[connector-proof] request failed:", error instanceof Error ? error.name : "unknown")
    return answer(respond(failure(500, null, -32603, "The server could not handle that request"), NO_STORE))
  }
}

// Every verb is exported so that, switched off, none of them answers with anything but 404.
export {
  handle as GET,
  handle as HEAD,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
  handle as OPTIONS,
}
