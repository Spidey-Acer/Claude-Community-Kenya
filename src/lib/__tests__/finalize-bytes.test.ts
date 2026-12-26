// Finalize decides by the first bytes, and a file that is not an allowed kind is
// removed at once. Only the storage transport, database and session are faked.

import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest"
import { NextRequest } from "next/server"
import { S3Client } from "@aws-sdk/client-s3"

vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", name: "Org", email: "o@example.com", role: "ADMIN" } })),
}))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: vi.fn(async () => "u1") }))
vi.mock("@/lib/rate-limit", async (load) => ({
  ...(await load<typeof import("@/lib/rate-limit")>()),
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
}))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn(() => ({})) }))
vi.mock("@/lib/gallery/derivatives", () => ({ generateAndUploadDerivatives: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => ({ active: true, emailVerified: new Date() })) },
    meetupPhoto: { findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
    communitySubmission: { findFirst: vi.fn(async () => null) },
  },
}))

import { prisma } from "@/lib/prisma"
import { generateCsrfToken } from "@/lib/csrf"
import { generateAndUploadDerivatives } from "@/lib/gallery/derivatives"
import { POST as photoFinalize } from "@/app/api/admin/photos/finalize/route"
import { POST as showcaseFinalize } from "@/app/api/showcase/media/finalize/route"

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0))
const pad = (head: number[]) => new Uint8Array([...head, ...new Array(24).fill(0)])
const ftyp = (brand: string) => pad([0, 0, 0, 24, ...ascii(`ftyp${brand}`)])

const JPEG = pad([0xff, 0xd8, 0xff, 0xe0])
const PAGE = pad(ascii("<!doctype html><script>"))
const SVG = pad(ascii("<svg xmlns='x'>"))

let stored: Uint8Array | null
let sent: { name: string; key: string }[]

beforeAll(() => {
  for (const name of ["ACCOUNT_ID", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY", "BUCKET"]) {
    process.env[`R2_${name}`] = "made-up"
  }
  process.env.R2_PUBLIC_BASE_URL = "https://media.invalid"
})

beforeEach(() => {
  vi.clearAllMocks()
  stored = JPEG
  sent = []
  vi.spyOn(S3Client.prototype, "send").mockImplementation((async (command: {
    constructor: { name: string }
    input: { Key: string }
  }) => {
    sent.push({ name: command.constructor.name, key: command.input.Key })
    if (command.constructor.name !== "GetObjectCommand") return {}
    if (!stored) throw new Error("NoSuchKey")
    const bytes = stored
    return { Body: { transformToByteArray: async () => bytes }, ContentRange: `bytes 0-1/${bytes.length}` }
  }) as never)
  pending()
  vi.mocked(prisma.meetupPhoto.deleteMany).mockResolvedValue({ count: 1 })
})

function pending(over: { storageKey?: string | null; url?: string } = {}) {
  vi.mocked(prisma.meetupPhoto.findUnique).mockResolvedValue({
    id: "photo-1",
    eventId: "evt-1",
    storageKey: null,
    url: "",
    event: { slug: "meetup" },
    ...over,
  } as never)
}

function request(body: unknown): NextRequest {
  return new NextRequest("http://localhost/finalize", {
    method: "POST",
    headers: { "x-csrf-token": generateCsrfToken() },
    body: JSON.stringify(body),
  })
}

const photo = (contentType = "image/jpeg", ext?: string) =>
  photoFinalize(request({ photoId: "photo-1", contentType, ext }))
const removed = () => sent.filter((c) => c.name === "DeleteObjectCommand").map((c) => c.key)

describe("gallery finalize", () => {
  it.each([
    ["a web page", PAGE],
    ["an SVG", SVG],
    ["a video", ftyp("isom")],
    ["an empty file", new Uint8Array()],
  ])("removes %s and its photo row, and says so", async (_label, bytes) => {
    stored = bytes
    const response = await photo()
    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain("was not kept")
    expect(removed()).toEqual(["events/meetup/original/photo-1.jpg"])
    expect(prisma.meetupPhoto.deleteMany).toHaveBeenCalledWith({
      where: { id: "photo-1", storageKey: null, url: "" },
    })
    expect(generateAndUploadDerivatives).not.toHaveBeenCalled()
  })

  it.each([
    ["image/jpeg", JPEG, "image/jpeg", "jpg"],
    ["image/png", pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png", "png"],
    ["image/webp", pad(ascii("RIFF0000WEBP")), "image/webp", "webp"],
    ["image/gif", pad(ascii("GIF89a")), "image/gif", "gif"],
    // Declared one way, bytes another: stored as what the bytes are.
    ["image/jpeg", pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png", "jpg"],
  ])("keeps a declared %s and stores it as its bytes say", async (declared, bytes, actual, ext) => {
    stored = bytes
    expect((await photo(declared)).status).toBe(200)
    expect(generateAndUploadDerivatives).toHaveBeenCalledWith(expect.anything(), "events/meetup/photo-1", ext, actual)
    expect(removed()).toEqual([])
  })

  it("ignores an ending sent by the caller", async () => {
    expect((await photo("image/jpeg", "html")).status).toBe(200)
    expect(sent[0].key).toBe("events/meetup/original/photo-1.jpg")
  })

  it.each([
    ["image/avif", "avif", "avif"],
    ["image/heic", "heic", "heic"],
    ["image/heif", "mif1", "heif"],
  ])("refuses %s in a plain sentence, without decoding it", async (declared, brand, ext) => {
    stored = ftyp(brand)
    const response = await photo(declared)
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe("This picture format is not accepted yet. Use JPEG, PNG or WebP.")
    expect(removed()).toEqual([`events/meetup/original/photo-1.${ext}`])
    expect(prisma.meetupPhoto.deleteMany).toHaveBeenCalled()
    expect(generateAndUploadDerivatives).not.toHaveBeenCalled()
  })

  it("leaves a photo that already finished exactly as it is", async () => {
    pending({ storageKey: "events/meetup/photo-1" })
    stored = PAGE
    expect((await photo()).status).toBe(200)
    expect(sent).toEqual([])
    expect(prisma.meetupPhoto.deleteMany).not.toHaveBeenCalled()
  })

  it("never removes a record that did not come from an upload", async () => {
    pending({ url: "https://old.invalid/a.jpg" })
    stored = PAGE
    expect((await photo()).status).toBe(400)
    expect(removed()).toEqual([])
    expect(prisma.meetupPhoto.deleteMany).not.toHaveBeenCalled()
  })

  it("removes nothing when the file cannot be read", async () => {
    stored = null
    expect((await photo()).status).toBe(500)
    expect(removed()).toEqual([])
    expect(prisma.meetupPhoto.deleteMany).not.toHaveBeenCalled()
  })
})

describe("showcase finalize", () => {
  const uuid = "0b8e6f2a-91c4-4d7e-a3b1-5c6d7e8f9a0b"
  const key = `showcase/pending/u1/${uuid}`

  it.each([
    ["a web page", PAGE],
    ["an SVG", SVG],
    ["an AVIF picture", ftyp("avif")],
    ["a HEIC picture", ftyp("heic")],
    ["a HEIF picture", ftyp("mif1")],
  ])("removes %s and says so", async (_label, bytes) => {
    stored = bytes
    const response = await showcaseFinalize(request({ key }))
    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain("was not kept")
    expect(removed()).toEqual([key])
  })

  // The upload address the member holds stays usable after this call, so what
  // was checked moves to a key they have no address for.
  it.each([
    ["video", ftyp("isom")],
    ["GIF", pad(ascii("GIF89a"))],
  ])("copies a checked %s to a new key and deletes the pending one", async (_label, bytes) => {
    stored = bytes
    const response = await showcaseFinalize(request({ key }))
    expect(response.status).toBe(200)
    const { media } = (await response.json()).data
    expect(media.key).toMatch(/^showcase\/media\/u1\/[0-9a-f-]{36}$/)
    expect(media.url).toBe(`https://media.invalid/${media.key}`)
    expect(sent.filter((c) => c.name === "PutObjectCommand").map((c) => c.key)).toEqual([media.key])
    expect(removed()).toEqual([key])
  })

  it("leaves a file that a post already shows exactly as it is", async () => {
    vi.mocked(prisma.communitySubmission.findFirst).mockResolvedValueOnce({ id: "post-1" } as never)
    stored = PAGE
    expect((await showcaseFinalize(request({ key }))).status).toBe(409)
    expect(sent).toEqual([])
    expect(prisma.communitySubmission.findFirst).toHaveBeenCalledWith({
      where: { media: { array_contains: [{ key }] } },
      select: { id: true },
    })
  })

  it("reads the stored file once, so what is checked is what is decoded", async () => {
    stored = JPEG
    await showcaseFinalize(request({ key }))
    expect(sent.filter((c) => c.name === "GetObjectCommand")).toHaveLength(1)
  })

  it.each([
    `showcase/pending/u1/../../media/u2/${uuid}`,
    "showcase/pending/u1/%2e%2e/x",
    `showcase/pending/u1/${uuid}/..`,
    `${key}?x=1`,
    "showcase/pending/u1/abc",
  ])("refuses %s before touching storage", async (bad) => {
    stored = ftyp("isom")
    expect((await showcaseFinalize(request({ key: bad }))).status).toBe(403)
    expect(sent).toEqual([])
  })

  it.each([404, 403])("calls a storage %s for the file an unknown upload", async (status) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.mocked(S3Client.prototype.send).mockRejectedValueOnce(
      Object.assign(new Error("no"), { $metadata: { httpStatusCode: status } }) as never,
    )
    const response = await showcaseFinalize(request({ key }))
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe("Unknown upload")
  })

  it("removes nothing under another member's prefix", async () => {
    stored = PAGE
    expect((await showcaseFinalize(request({ key: `showcase/pending/u2/${uuid}` }))).status).toBe(403)
    expect(sent).toEqual([])
  })
})
