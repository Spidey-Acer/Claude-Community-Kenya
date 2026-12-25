/**
 * The connector proof: one fixed key, one `whoami` tool, to learn whether Claude
 * on the web, the phone and in Claude Code sends the key in a request header.
 * Temporary: it reads no database and switches itself off.
 */
import { createHash, timingSafeEqual } from "node:crypto"
import { z } from "zod"
import type { McpServer } from "@/lib/mcp/protocol"

/** End of 31 January 2027 in Nairobi. A forgotten test must not stay open. */
const ENDS_AT = Date.parse("2027-01-31T21:00:00Z")

const HASH_FORMAT = /^[0-9a-f]{64}$/
const NAME_FORMAT = /^[A-Za-z0-9][A-Za-z0-9 ._'-]{0,39}$/
/** The whole header value. Two headers arrive joined by a comma, so they fail too. */
const BEARER_KEY = /^Bearer (cckc_[A-Za-z0-9_-]{43})$/

const KNOWN_METHODS = new Set([
  "initialize",
  "notifications/initialized",
  "ping",
  "server/discover",
  "tools/list",
  "tools/call",
])
const MAX_AGENT = 120

export interface Proof {
  hash: Buffer
  name: string
}

/** `null` means the endpoint does not exist: unset, malformed or past its end. */
export function readProof(): Proof | null {
  const hash = process.env.CONNECTOR_PROOF_HASH
  const name = process.env.CONNECTOR_PROOF_NAME
  if (Date.now() >= ENDS_AT) return null
  if (!hash || !HASH_FORMAT.test(hash) || !name || !NAME_FORMAT.test(name)) return null
  return { hash: Buffer.from(hash, "hex"), name }
}

/** One word for the log: how the Authorization header fared. Only "ok" gets in. */
export type KeyState = "ok" | "absent" | "malformed" | "wrong"

export function checkKey(authorization: string | null, proof: Proof): KeyState {
  if (authorization === null) return "absent"
  const key = authorization.match(BEARER_KEY)?.[1]
  if (!key) return "malformed"
  // Both sides are 32 bytes, so the compare takes the same time for any key.
  return timingSafeEqual(createHash("sha256").update(key).digest(), proof.hash) ? "ok" : "wrong"
}

export function whoamiServer(name: string): McpServer {
  const tool = {
    name: "whoami",
    title: "Who am I",
    description: "Says which connection this is. Reads nothing and changes nothing.",
    inputSchema: z.toJSONSchema(z.strictObject({}), { io: "input" }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  }
  return {
    instructions: "A connection test for Claude Community Kenya. It has one tool, whoami.",
    cacheScope: "private",
    listTools: () => [tool],
    callTool: async (asked) =>
      asked === tool.name ? { content: [{ type: "text", text: `Connected as ${name}` }], isError: false } : null,
  }
}

/** The body's method if it is a known one, else "-": caller text never reaches the log. */
export function knownMethod(body: string): string {
  try {
    const method: unknown = (JSON.parse(body) as { method?: unknown } | null)?.method
    return typeof method === "string" && KNOWN_METHODS.has(method) ? method : "-"
  } catch {
    return "-" // Not JSON: the protocol layer answers that.
  }
}

/** The one line that tells web, phone and Claude Code apart. */
export function logCall(status: number, auth: KeyState, userAgent: string | null, method: string) {
  const printable = (userAgent ?? "").replace(/[^\x20-\x7e]/g, "")
  // An agent string carrying a key or a hash is dropped whole.
  const agent = /cckc_|[0-9a-f]{64}/i.test(printable) ? "-" : printable.slice(0, MAX_AGENT)
  console.info(
    `[connector-proof] ${new Date().toISOString()} status=${status} auth=${auth} method=${method} ua=${JSON.stringify(agent)}`,
  )
}
