// The service key cannot write a photo record directly, and uploads take a
// fixed list of picture types.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

const TOKEN = "a".repeat(64)
const headersMock = vi.hoisted(() => vi.fn())

vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", name: "Org", email: "o@example.com", role: "ADMIN" } })),
}))
vi.mock("next/headers", () => ({ headers: headersMock }))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn(() => ({})) }))
vi.mock("@/lib/supabase", () => ({ deleteImage: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: { findUnique: vi.fn(async () => ({ slug: "meetup" })) },
    meetupPhoto: {
      create: vi.fn(async () => ({ id: "photo-1" })),
      findUnique: vi.fn(async () => null),
    },
  },
}))
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: vi.fn(async () => "https://storage.invalid/put") }))
vi.mock("@/lib/gallery/r2", async (load) => ({
  ...(await load<typeof import("@/lib/gallery/r2")>()),
  r2Bucket: () => "bucket",
  r2Client: () => ({}),
}))

import { prisma } from "@/lib/prisma"
import { generateCsrfToken } from "@/lib/csrf"
import { POST as createRecord } from "@/app/api/admin/photos/route"
import { POST as presign } from "@/app/api/admin/photos/presign/route"
import { POST as finalize } from "@/app/api/admin/photos/finalize/route"

function request(path: string, body: unknown, asKey = false): NextRequest {
  const headers: Record<string, string> = asKey
    ? { authorization: `Bearer ${TOKEN}` }
    : { "x-csrf-token": generateCsrfToken() }
  headersMock.mockResolvedValue(new Headers(headers))
  return new NextRequest(`http://localhost${path}`, { method: "POST", headers, body: JSON.stringify(body) })
}

const record = { url: "https://ours.supabase.co/storage/v1/object/public/x/a.jpg" }
const files = (contentType: string) => ({
  eventId: "evt-1",
  files: [{ fileName: "a.jpg", contentType, size: 10 }],
})
const done = (contentType: string) => ({ photoId: "photo-1", ext: "jpg", contentType })

beforeEach(() => {
  vi.clearAllMocks()
  process.env.CCK_SERVICE_TOKEN = TOKEN
})
afterEach(() => {
  delete process.env.CCK_SERVICE_TOKEN
})

describe("POST /api/admin/photos", () => {
  it("refuses the service key", async () => {
    expect((await createRecord(request("/api/admin/photos", record, true))).status).toBe(403)
    expect(prisma.meetupPhoto.create).not.toHaveBeenCalled()
  })

  it("still takes a signed-in admin", async () => {
    expect((await createRecord(request("/api/admin/photos", record))).status).toBe(201)
  })
})

describe("picture types", () => {
  it.each(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic", "image/heif"])(
    "takes %s",
    async (type) => {
      expect((await presign(request("/p", files(type)))).status).toBe(201)
      // 404: past validation, and the mock has no such photo.
      expect((await finalize(request("/f", done(type)))).status).toBe(404)
    },
  )

  it.each(["image/svg+xml", "image/SVG+xml", "image/svg", "image/bmp", "image/png; x", "image/", "text/html"])(
    "refuses %s",
    async (type) => {
      expect((await presign(request("/p", files(type)))).status).toBe(400)
      expect((await finalize(request("/f", done(type)))).status).toBe(400)
      expect(prisma.meetupPhoto.create).not.toHaveBeenCalled()
    },
  )
})
