// deleteImage removes only a file in our own bucket on our own storage host.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const remove = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ours.supabase.co"
  return vi.fn(async () => ({ error: null }))
})

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ storage: { from: () => ({ remove }) } }),
}))

import { deleteImage, STORAGE_BUCKET } from "@/lib/supabase"

const HOST = "https://ours.supabase.co"
const BASE = `${HOST}/storage/v1/object/public/${STORAGE_BUCKET}`

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  remove.mockClear()
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
})
afterEach(() => warn.mockRestore())

describe("deleteImage", () => {
  it("removes one of our files", async () => {
    await deleteImage(`${BASE}/events/1700000000000-poster.v2.jpg`)
    expect(remove).toHaveBeenCalledWith(["events/1700000000000-poster.v2.jpg"])
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ["another host", `https://other.supabase.co/storage/v1/object/public/${STORAGE_BUCKET}/events/a.jpg`],
    ["a lookalike host", `${HOST}.evil.com/storage/v1/object/public/${STORAGE_BUCKET}/events/a.jpg`],
    ["user info before another host", `${HOST}@evil.com/storage/v1/object/public/${STORAGE_BUCKET}/events/a.jpg`],
    ["another bucket", `${HOST}/storage/v1/object/public/other/events/a.jpg`],
    ["a bucket with a longer name", `${BASE}-x/events/a.jpg`],
    ["encoded slashes", `${BASE}/events%2Fa.jpg`],
    ["encoded dots", `${BASE}/events/%2e%2e/a.jpg`],
    ["dot segments", `${BASE}/events/../a.jpg`],
    ["a single dot", `${BASE}/./a.jpg`],
    ["leaving the bucket", `${BASE}/../other/a.jpg`],
    ["an empty segment", `${BASE}//a.jpg`],
    ["a backslash", `${BASE}/events\\a.jpg`],
    ["a query string", `${BASE}/events/a.jpg?download=x`],
    ["a fragment", `${BASE}/events/a.jpg#x`],
    ["a trailing newline", `${BASE}/events/a.jpg\n`],
    ["the media domain", "https://media.claudekenya.org/events/x/full/a.webp"],
    ["our path on the media domain", `https://media.claudekenya.org/storage/v1/object/public/${STORAGE_BUCKET}/a.jpg`],
    ["no file", `${BASE}/`],
    ["an empty value", ""],
    ["not an address", "a.jpg"],
  ])("removes nothing for %s, and logs without the address", async (_label, address) => {
    await deleteImage(address)
    expect(remove).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/https?:|a\.(jpg|webp)/)
  })
})
