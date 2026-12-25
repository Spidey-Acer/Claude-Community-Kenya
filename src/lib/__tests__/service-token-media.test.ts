// The private tools that write media still work with the narrowed key: each
// route they call runs with real permission and CSRF checks, storage mocked.

import { describe, it, expect, vi, beforeAll, afterAll } from "vitest"
import { NextRequest } from "next/server"

const TOKEN = "a".repeat(64)

vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ authorization: `Bearer ${"a".repeat(64)}` })),
}))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn(() => ({})) }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      findUnique: vi.fn(async () => ({ id: "evt-1", slug: "meetup" })),
      update: vi.fn(async () => ({ id: "evt-1" })),
    },
    meetupPhoto: {
      create: vi.fn(async () => ({ id: "photo-1" })),
      findUnique: vi.fn(async () => ({
        id: "photo-1", eventId: "evt-1", storageKey: null, url: "", event: { slug: "meetup" },
      })),
      update: vi.fn(async () => ({})),
    },
  },
}))
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: vi.fn(async () => "https://storage.invalid/put") }))
vi.mock("@/lib/gallery/r2", async (load) => ({
  ...(await load<typeof import("@/lib/gallery/r2")>()),
  r2Bucket: () => "bucket",
  r2Client: () => ({ send: async () => ({ Body: { transformToByteArray: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0]) } }) }),
}))
vi.mock("@/lib/gallery/derivatives", () => ({
  generateAndUploadDerivatives: vi.fn(),
}))
vi.mock("@/lib/supabase", () => ({ uploadImage: vi.fn(async () => "https://storage.invalid/events/p.jpg") }))

import { POST as presign } from "@/app/api/admin/photos/presign/route"
import { POST as finalize } from "@/app/api/admin/photos/finalize/route"
import { POST as upload } from "@/app/api/admin/upload/route"
import { PATCH as patchEvent } from "@/app/api/admin/events/[id]/route"

const authorization = `Bearer ${TOKEN}`

function json(path: string, body: unknown, method = "POST"): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { authorization, "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

beforeAll(() => {
  process.env.CCK_SERVICE_TOKEN = TOKEN
})
afterAll(() => {
  delete process.env.CCK_SERVICE_TOKEN
})

describe("media tools with the service key", () => {
  it("gallery_upload: presign, then finalize", async () => {
    const files = [{ fileName: "a.jpg", contentType: "image/jpeg", size: 10 }]
    expect((await presign(json("/api/admin/photos/presign", { eventId: "evt-1", files }))).status).toBe(201)
    const done = { photoId: "photo-1", ext: "jpg", contentType: "image/jpeg" }
    expect((await finalize(json("/api/admin/photos/finalize", done))).status).toBe(200)
  })

  it("upload_image and event_set_poster: upload, then set the poster", async () => {
    const form = new FormData()
    form.append("file", new Blob([new Uint8Array([1])], { type: "image/jpeg" }), "p.jpg")
    form.append("folder", "events")
    const request = new NextRequest("http://localhost/api/admin/upload?folder=events", {
      method: "POST",
      headers: { authorization },
      body: form,
    })
    expect((await upload(request)).status).toBe(200)
    const patch = json("/api/admin/events/evt-1", { posterUrl: "https://storage.invalid/p.jpg" }, "PATCH")
    expect((await patchEvent(patch, { params: Promise.resolve({ id: "evt-1" }) })).status).toBe(200)
  })
})
