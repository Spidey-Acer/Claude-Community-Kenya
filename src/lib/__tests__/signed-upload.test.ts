// The upload address must sign the file type and length. The real signer runs
// here with made-up credentials, and the address itself is read.

import { describe, it, expect, vi, beforeAll } from "vitest"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { NextRequest } from "next/server"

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
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => ({ active: true, emailVerified: new Date() })) },
    event: { findUnique: vi.fn(async () => ({ slug: "meetup" })) },
    meetupPhoto: { create: vi.fn(async () => ({ id: "photo-1" })) },
  },
}))

import { generateCsrfToken } from "@/lib/csrf"
import { POST as photoPresign } from "@/app/api/admin/photos/presign/route"
import { POST as showcasePresign } from "@/app/api/showcase/media/presign/route"

beforeAll(() => {
  for (const name of ["ACCOUNT_ID", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY", "BUCKET"]) {
    process.env[`R2_${name}`] = "made-up"
  }
})

function request(body: unknown): NextRequest {
  return new NextRequest("http://localhost/presign", {
    method: "POST",
    headers: { "x-csrf-token": generateCsrfToken() },
    body: JSON.stringify(body),
  })
}

interface Upload {
  uploadUrl: string
  contentType: string
  ext?: string
}

async function photoUpload(fileName: string, contentType: string): Promise<Upload> {
  const response = await photoPresign(request({ eventId: "evt-1", files: [{ fileName, contentType, size: 1234 }] }))
  expect(response.status).toBe(201)
  return (await response.json()).data.uploads[0]
}

async function showcaseUpload(contentType: string): Promise<Upload> {
  const response = await showcasePresign(request({ files: [{ fileName: "a.html", contentType, size: 1234 }] }))
  expect(response.status).toBe(201)
  return (await response.json()).data.uploads[0]
}

const signed = (url: string) => new URL(url).searchParams.get("X-Amz-SignedHeaders")

describe("upload addresses", () => {
  it("the gallery address signs the type and the length", async () => {
    const upload = await photoUpload("a.jpg", "image/jpeg")
    expect(signed(upload.uploadUrl)).toBe("content-length;content-type;host")
    expect(upload.contentType).toBe("image/jpeg")
  })

  it("the showcase address signs the type and the length, and says which type to send", async () => {
    const upload = await showcaseUpload("video/mp4")
    expect(signed(upload.uploadUrl)).toBe("content-length;content-type;host")
    expect(upload.contentType).toBe("video/mp4")
  })

  it.each([
    ["page.html", "image/jpeg", "jpg"],
    ["drawing.svg", "image/png", "png"],
    ["x", "image/webp", "webp"],
    ["x.exe", "image/gif", "gif"],
    ["x.html", "image/avif", "avif"],
    ["IMG.PNG", "image/heic", "heic"],
    ["x.js", "image/heif", "heif"],
  ])("takes the stored ending of %s from the type %s", async (fileName, contentType, ext) => {
    const upload = await photoUpload(fileName, contentType)
    expect(upload.ext).toBe(ext)
    expect(new URL(upload.uploadUrl).pathname.endsWith(`/original/photo-1.${ext}`)).toBe(true)
  })
})

describe("no third place can mint an unsigned upload address", () => {
  it("only the shared helper signs a PutObject", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        if (name === "__tests__" || name === "generated") return []
        return statSync(path).isDirectory() ? files(path) : [path]
      })
    const signers = files("src").filter((path) => {
      const source = readFileSync(path, "utf8")
      return source.includes("getSignedUrl(") && source.includes("PutObjectCommand")
    })
    expect(signers.map((path) => path.replace(/\\/g, "/"))).toEqual(["src/lib/gallery/signed-put.ts"])
  })
})
