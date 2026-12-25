import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { create, sendEmail, allowPublicFormMail } = vi.hoisted(() => ({
  create: vi.fn(),
  sendEmail: vi.fn(async () => true),
  allowPublicFormMail: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({ prisma: { contactMessage: { create } } }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/email", () => ({ sendEmail }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
  RateLimits: { CONTACT: {} },
  allowPublicFormMail,
}))

import { POST } from "../route"

const send = () =>
  POST(
    new NextRequest("http://localhost/api/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "Ada Test",
        email: "ada@example.com",
        subject: "A question",
        message: "Is the event on Saturday open to newcomers?",
      }),
    }),
  )

beforeEach(() => vi.clearAllMocks())

describe("POST /api/contact and the daily mail total", () => {
  it("saves and sends while there is room", async () => {
    allowPublicFormMail.mockResolvedValue(true)
    expect((await send()).status).toBe(200)
    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(allowPublicFormMail).toHaveBeenCalledWith(expect.anything(), "notice")
  })

  it("saves, answers the same and sends nothing once it is spent", async () => {
    allowPublicFormMail.mockResolvedValue(false)
    expect((await send()).status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    expect(sendEmail).not.toHaveBeenCalled()
  })
})
