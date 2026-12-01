// API-level tests for POST /api/impact-lab/partners. Mocking pattern follows
// src/app/api/events/[slug]/__tests__/participation-routes.test.ts.

import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: { impactLabPartnerApplication: { create: vi.fn() } },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
  RateLimits: { PARTNER_APPLY: {} },
}))
vi.mock("@/lib/email", () => ({
  sendPartnerApplicationNotification: vi.fn(async () => true),
}))

import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/rate-limit"
import { sendPartnerApplicationNotification } from "@/lib/email"
import { POST } from "../route"

const VALID = {
  orgName: "Coast General Outpatient Unit",
  orgType: "HOSPITAL",
  contactName: "Unit Manager",
  email: "unit@example.org",
  phone: "",
  problemTitle: "Nobody can see the outpatient queue",
  problem:
    "Patients wait for hours at outpatients and staff only learn how long the queue is when the waiting area is full and people start leaving.",
  affected: "Roughly 300 outpatients a day and the triage nurses.",
  dataAvailable: "A paper register at reception, no digital system.",
  preferredCity: "Mombasa",
}

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/impact-lab/partners", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.impactLabPartnerApplication.create).mockResolvedValue({ id: "app-1" } as never)
})

describe("POST /api/impact-lab/partners", () => {
  it("stores a valid application without the honeypot key and notifies organisers", async () => {
    const response = await POST(post({ ...VALID, website: "" }))
    expect(response.status).toBe(201)
    expect((await response.json()).success).toBe(true)

    const args = vi.mocked(prisma.impactLabPartnerApplication.create).mock.calls[0][0] as { data: Record<string, unknown> }
    expect(args.data).not.toHaveProperty("website")
    expect(args.data).toMatchObject({ orgName: VALID.orgName, orgType: "HOSPITAL", preferredCity: "Mombasa" })
    expect(args.data.phone).toBeUndefined()

    expect(sendPartnerApplicationNotification).toHaveBeenCalledWith({
      orgName: VALID.orgName,
      orgTypeLabel: "Hospital or health facility",
      preferredCity: "Mombasa",
    })
  })

  it("answers a filled honeypot with the normal success and writes nothing", async () => {
    const response = await POST(post({ ...VALID, website: "http://spam.example" }))
    expect(response.status).toBe(201)
    expect((await response.json()).success).toBe(true)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
    expect(sendPartnerApplicationNotification).not.toHaveBeenCalled()
  })

  it("returns field-level errors for invalid input", async () => {
    const response = await POST(post({ ...VALID, orgType: "COMPANY", problem: "short" }))
    expect(response.status).toBe(400)
    const json = await response.json()
    expect(json.details).toHaveProperty("orgType")
    expect(json.details).toHaveProperty("problem")
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("rejects a body that is not JSON", async () => {
    const response = await POST(post("not json"))
    expect(response.status).toBe(400)
  })

  it("returns 429 when the daily cap is spent", async () => {
    vi.mocked(rateLimit).mockResolvedValueOnce({ success: false, headers: {} } as never)
    const response = await POST(post(VALID))
    expect(response.status).toBe(429)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("returns 500 and sends nothing when the write fails", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.create).mockRejectedValueOnce(new Error("db down"))
    const response = await POST(post(VALID))
    expect(response.status).toBe(500)
    expect(sendPartnerApplicationNotification).not.toHaveBeenCalled()
  })

  it("still succeeds when the notification email fails", async () => {
    vi.mocked(sendPartnerApplicationNotification).mockRejectedValueOnce(new Error("mail down"))
    const response = await POST(post(VALID))
    expect(response.status).toBe(201)
  })
})
