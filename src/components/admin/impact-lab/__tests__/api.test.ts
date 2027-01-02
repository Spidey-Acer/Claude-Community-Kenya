import { afterEach, describe, expect, it, vi } from "vitest"
import { apiGet } from "../api"

const reply = (status: number, error: string) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false, error }), { status })))
afterEach(() => vi.unstubAllGlobals())

describe("a refused lab request", () => {
  it("says the role cannot see it, not 'Forbidden'", async () => {
    reply(403, "Forbidden")
    await expect(apiGet("/x")).rejects.toThrow("Your role cannot see this")
  })
  it("keeps any other reason", async () => {
    reply(403, "Invalid CSRF token")
    await expect(apiGet("/x")).rejects.toThrow("Invalid CSRF token")
  })
})
