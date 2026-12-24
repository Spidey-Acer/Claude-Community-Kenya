/**
 * MCP over Streamable HTTP, both eras, with no session state.
 * Modern (2026-07-28): per-request `_meta` and mirrored headers.
 * Legacy (2025-06-18, 2025-11-25): `initialize` handshake.
 */
import { INSTRUCTIONS } from "./tools/shared"
import { callTool, listTools } from "./tools"

export const MODERN_VERSION = "2026-07-28"
const LEGACY_VERSIONS = ["2025-11-25", "2025-06-18"]
export const SUPPORTED_VERSIONS = [MODERN_VERSION, ...LEGACY_VERSIONS]

export const ERROR = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  headerMismatch: -32020,
  unsupportedVersion: -32022,
} as const

const META_VERSION = "io.modelcontextprotocol/protocolVersion"
const META_CAPABILITIES = "io.modelcontextprotocol/clientCapabilities"
const SERVER_INFO = { name: "claude-community-kenya", title: "Claude Community Kenya", version: "1.0.0" }
const CACHE = { ttlMs: 3_600_000, cacheScope: "public" }

type Id = string | number
type Obj = Record<string, unknown>

export interface McpReply {
  status: number
  /** `null` means no body (an accepted notification). */
  body: Obj | null
}

const isObject = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v)

export function failure(status: number, id: Id | null, code: number, message: string, data?: Obj): McpReply {
  return { status, body: { jsonrpc: "2.0", ...(id !== null && { id }), error: { code, message, ...(data && { data }) } } }
}

const success = (id: Id, result: Obj): McpReply => ({ status: 200, body: { jsonrpc: "2.0", id, result } })

const unsupported = (id: Id, requested: unknown) =>
  failure(400, id, ERROR.unsupportedVersion, "Unsupported protocol version", {
    supported: SUPPORTED_VERSIONS,
    requested,
  })

/** `Mcp-Name` may arrive in the Base64 sentinel form. */
function decodeHeader(value: string | null): string | null {
  const match = value?.match(/^=\?base64\?(.*)\?=$/)
  return match ? Buffer.from(match[1], "base64").toString("utf8") : value
}

export async function handleMessage(headers: Headers, text: string): Promise<McpReply> {
  let message: unknown
  try {
    message = JSON.parse(text)
  } catch {
    return failure(400, null, ERROR.parse, "Parse error")
  }
  if (!isObject(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return failure(400, null, ERROR.invalidRequest, "Send one JSON-RPC 2.0 message; batches are not supported")
  }
  // A notification has no id and gets no answer.
  if (message.id === undefined) return { status: 202, body: null }
  const id = message.id
  if (typeof id !== "string" && typeof id !== "number") {
    return failure(400, null, ERROR.invalidRequest, "The request id must be a string or a number")
  }

  const method = message.method
  const params = isObject(message.params) ? message.params : {}
  const meta = isObject(params._meta) ? params._meta : {}
  const headerVersion = headers.get("mcp-protocol-version")
  const modern =
    meta[META_VERSION] !== undefined || headerVersion === MODERN_VERSION || method === "server/discover"

  if (modern) return handleModern(headers, id, method, params, meta)

  if (method !== "initialize" && headerVersion !== null && !LEGACY_VERSIONS.includes(headerVersion)) {
    return unsupported(id, headerVersion)
  }
  return handleLegacy(id, method, params)
}

async function handleModern(headers: Headers, id: Id, method: string, params: Obj, meta: Obj): Promise<McpReply> {
  const version = meta[META_VERSION]
  if (typeof version !== "string" || !isObject(meta[META_CAPABILITIES])) {
    return failure(400, id, ERROR.invalidParams, `params._meta must carry ${META_VERSION} and ${META_CAPABILITIES}`)
  }
  const mismatch = (header: string) =>
    failure(400, id, ERROR.headerMismatch, `Header mismatch: ${header} is missing or does not match the body`)
  if (headers.get("mcp-protocol-version") !== version) return mismatch("MCP-Protocol-Version")
  if (!SUPPORTED_VERSIONS.includes(version)) return unsupported(id, version)
  if (headers.get("mcp-method") !== method) return mismatch("Mcp-Method")
  if (method === "tools/call" && decodeHeader(headers.get("mcp-name")) !== params.name) return mismatch("Mcp-Name")

  const complete = (result: Obj) =>
    success(id, {
      resultType: "complete",
      ...result,
      _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO },
    })

  if (method === "server/discover") {
    return complete({
      supportedVersions: SUPPORTED_VERSIONS,
      capabilities: { tools: {} },
      instructions: INSTRUCTIONS,
      ...CACHE,
    })
  }
  if (method === "tools/list") return complete({ tools: listTools(), ...CACHE })
  if (method === "tools/call") {
    const result = await callTool(params.name, params.arguments)
    return result ? complete({ ...result }) : unknownTool(id)
  }
  return failure(404, id, ERROR.methodNotFound, "Method not found")
}

const unknownTool = (id: Id) =>
  failure(200, id, ERROR.invalidParams, "Unknown tool. Call tools/list to see the tools.")

async function handleLegacy(id: Id, method: string, params: Obj): Promise<McpReply> {
  if (method === "initialize") {
    const asked = params.protocolVersion
    return success(id, {
      protocolVersion: LEGACY_VERSIONS.find((v) => v === asked) ?? LEGACY_VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS,
    })
  }
  if (method === "ping") return success(id, {})
  if (method === "tools/list") return success(id, { tools: listTools() })
  if (method === "tools/call") {
    const result = await callTool(params.name, params.arguments)
    return result ? success(id, { ...result }) : unknownTool(id)
  }
  return failure(200, id, ERROR.methodNotFound, "Method not found")
}
