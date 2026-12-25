import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { handleMessage } from "@/lib/mcp/protocol"

const MODERN = "2026-07-28"
const meta = { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientCapabilities": {} }

/** The exact bytes `/api/mcp` answers with, so a change for another endpoint cannot alter them unseen. */
async function reply(method: string, headers: Record<string, string>, params?: Record<string, unknown>) {
  const { status, body } = await handleMessage(new Headers(headers), JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }))
  return `${status} ${JSON.stringify(body)}`
}

const modern = (method: string) =>
  reply(method, { "mcp-protocol-version": MODERN, "mcp-method": method }, { _meta: meta })

describe("public MCP replies", () => {
  it("are byte for byte unchanged", async () => {
    const lines = [
      await modern("server/discover"),
      await modern("tools/list"),
      await reply("initialize", {}, { protocolVersion: "2025-06-18" }),
      await reply("tools/list", { "mcp-protocol-version": "2025-11-25" }),
    ]
    await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./__fixtures__/public-replies.txt")
  })
})
