// POST /api/impact-lab/partners: the public partner form. CSRF, the rate
// limit, Prisma and the email are mocked; the real contract module runs.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: { impactLabPartnerApplication: { create: vi.fn(), findFirst: vi.fn() } },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
  RateLimits: { PARTNER_APPLY: { name: "PARTNER_APPLY" } },
  allowPublicFormMail: vi.fn(async () => true),
}))
vi.mock("@/lib/email", () => ({ sendPartnerApplicationNotice: vi.fn(async () => true) }))

import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit } from "@/lib/rate-limit"
import { sendPartnerApplicationNotice } from "@/lib/email"
import { PARTNER_CONSENT_VERSION, PARTNER_RECEIVED_MESSAGE } from "@/lib/impact-lab/partner-application"
import { POST } from "../route"

const VALID = {
  orgName: "Coast General Outpatient Unit",
  sector: "HEALTH_FACILITY",
  contactName: "Wanjiku Test",
  role: "Unit manager",
  email: "unit.manager@example.org",
  phone: "+254 711 222 333",
  problem:
    "Patients wait for hours at outpatients and staff only learn how long the queue is when the waiting area is full and people start leaving.",
  dataAvailable: "A paper register at reception, no digital system.",
  availability: "NEXT_MONTH",
  consent: true,
}

/** Strings from VALID that must never come back in a public response. */
const PERSONAL = [VALID.contactName, VALID.email, "711", VALID.problem.slice(0, 30), VALID.dataAvailable, VALID.role]

function post(body: unknown, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest("http://localhost/api/impact-lab/partners", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  })
}

/** Reads the body and checks it echoes nothing the applicant sent. */
async function publicBody(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  for (const value of PERSONAL) expect(text).not.toContain(value)
  return JSON.parse(text) as Record<string, unknown>
}

let errorLog: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.impactLabPartnerApplication.findFirst).mockResolvedValue(null)
  vi.mocked(prisma.impactLabPartnerApplication.create).mockResolvedValue({ id: "app-1" } as never)
  errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined)
})

/** No log line may carry what the applicant typed. */
function expectCleanLogs() {
  const logged = JSON.stringify(errorLog.mock.calls)
  for (const value of PERSONAL) expect(logged).not.toContain(value)
}

describe("POST /api/impact-lab/partners", () => {
  it("stores a valid application with the consent stamp and returns the fixed message", async () => {
    const response = await POST(post({ ...VALID, website: "" }))
    expect(response.status).toBe(201)
    expect(await publicBody(response)).toEqual({ success: true, message: PARTNER_RECEIVED_MESSAGE })

    const { data } = vi.mocked(prisma.impactLabPartnerApplication.create).mock.calls[0][0] as {
      data: Record<string, unknown>
    }
    expect(data).not.toHaveProperty("website")
    expect(data).not.toHaveProperty("consent")
    expect(data).toMatchObject({
      orgName: VALID.orgName,
      sector: "HEALTH_FACILITY",
      contactName: VALID.contactName,
      role: VALID.role,
      email: VALID.email,
      phone: "+254711222333",
      availability: "NEXT_MONTH",
      consentVersion: PARTNER_CONSENT_VERSION,
    })
    expect(data.consentAt).toBeInstanceOf(Date)
    // No IP address and no user id are stored.
    expect(Object.keys(data).some((key) => /ip|user/i.test(key))).toBe(false)
  })

  it("sends the team notice with the organisation, sector and id only", async () => {
    await POST(post(VALID))
    expect(sendPartnerApplicationNotice).toHaveBeenCalledWith({
      id: "app-1",
      orgName: VALID.orgName,
      sectorLabel: "Hospital or health facility",
    })
  })

  it("answers a filled honeypot with the same 201 and writes nothing", async () => {
    const response = await POST(post({ ...VALID, website: "http://spam.example" }))
    expect(response.status).toBe(201)
    expect(await publicBody(response)).toEqual({ success: true, message: PARTNER_RECEIVED_MESSAGE })
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
    expect(sendPartnerApplicationNotice).not.toHaveBeenCalled()
  })

  it("returns 400 with our own field messages for invalid input", async () => {
    const response = await POST(post({ ...VALID, sector: "BANK", problem: "short", consent: false }))
    expect(response.status).toBe(400)
    const json = await publicBody(response)
    const details = json.details as Record<string, string>
    expect(Object.keys(details).sort()).toEqual(["consent", "problem", "sector"])
    expect(json.error).toBe("Please check the highlighted fields.")
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("returns 400 for unknown keys", async () => {
    const response = await POST(post({ ...VALID, status: "ACCEPTED" }))
    expect(response.status).toBe(400)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("returns 400 for a body that is not JSON", async () => {
    const response = await POST(post("not json"))
    expect(response.status).toBe(400)
    await publicBody(response)
  })

  it("returns 413 for a body over 16 KB, by header or by actual size", async () => {
    const big = { ...VALID, problem: "x".repeat(17 * 1024) }
    const byBody = await POST(post(big))
    expect(byBody.status).toBe(413)
    const byHeader = await POST(post(VALID, { "content-length": String(17 * 1024) }))
    expect(byHeader.status).toBe(413)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("answers a repeat from the same email within 24 hours with success and no new row", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.findFirst).mockResolvedValueOnce({ id: "earlier" } as never)
    const response = await POST(post(VALID))
    expect(response.status).toBe(201)
    expect(await publicBody(response)).toEqual({ success: true, message: PARTNER_RECEIVED_MESSAGE })
    const where = vi.mocked(prisma.impactLabPartnerApplication.findFirst).mock.calls[0][0]!.where as {
      email: string
      createdAt: { gte: Date }
    }
    expect(where.email).toBe(VALID.email)
    const hours = (Date.now() - where.createdAt.gte.getTime()) / 3_600_000
    expect(hours).toBeGreaterThan(23.9)
    expect(hours).toBeLessThan(24.1)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
    expect(sendPartnerApplicationNotice).not.toHaveBeenCalled()
  })

  it("returns 429 when the daily cap is spent", async () => {
    vi.mocked(rateLimit).mockResolvedValueOnce({ success: false, headers: { "Retry-After": "60" } } as never)
    const response = await POST(post(VALID))
    expect(response.status).toBe(429)
    await publicBody(response)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("returns 503 when the rate limiter itself fails", async () => {
    vi.mocked(rateLimit).mockRejectedValueOnce(new Error("redis down"))
    const response = await POST(post(VALID))
    expect(response.status).toBe(503)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("returns the CSRF refusal before doing anything else", async () => {
    const { NextResponse } = await import("next/server")
    vi.mocked(withCsrfProtection).mockReturnValueOnce(NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 }))
    const response = await POST(post(VALID))
    expect(response.status).toBe(403)
    expect(rateLimit).not.toHaveBeenCalled()
  })

  it("returns 500 with a fixed message and sends nothing when the write fails, logging no submission", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.create).mockRejectedValueOnce(
      new Error(`Invalid create: { email: "${VALID.email}", contactName: "${VALID.contactName}" }`),
    )
    const response = await POST(post(VALID))
    expect(response.status).toBe(500)
    expect((await publicBody(response)).error).toBe("We could not save this. Please try again in a few minutes.")
    expect(sendPartnerApplicationNotice).not.toHaveBeenCalled()
    expectCleanLogs()
  })

  it("returns 500 when the repeat check fails", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.findFirst).mockRejectedValueOnce(new Error("db down"))
    const response = await POST(post(VALID))
    expect(response.status).toBe(500)
    expect(prisma.impactLabPartnerApplication.create).not.toHaveBeenCalled()
  })

  it("still succeeds when the notice email fails, and logs nothing submitted", async () => {
    vi.mocked(sendPartnerApplicationNotice).mockRejectedValueOnce(new Error(`mail down for ${VALID.email}`))
    const response = await POST(post(VALID))
    expect(response.status).toBe(201)
    expectCleanLogs()
  })
})
