// The real limiter, with a store that fails only for the mail counters.
import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { create, sendEmail, store } = vi.hoisted(() => {
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.invalid"
  process.env.UPSTASH_REDIS_REST_TOKEN = "test"
  vi.stubEnv("NODE_ENV", "production")
  return { create: vi.fn(), sendEmail: vi.fn(async () => true), store: { answer: "error" } }
})
vi.mock("@upstash/redis", () => ({ Redis: class {} }))
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow() {}
    constructor(private config: { prefix: string }) {}
    async limit() {
      const mail = this.config.prefix.includes("PUBLIC_FORM_MAIL")
      if (mail && store.answer === "error") throw new Error("redis down")
      return { success: true, limit: 1, remaining: 1, reset: 0, reason: mail ? "timeout" : undefined }
    }
  },
}))
vi.mock("@/lib/prisma", () => ({ prisma: { contactMessage: { create } } }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/email", () => ({ sendEmail }))

import { POST } from "../route"

const body = JSON.stringify({
  name: "Ada Test",
  email: "ada@example.com",
  subject: "A question",
  message: "Is the event on Saturday open to newcomers?",
})

describe("POST /api/contact when the mail counter cannot be read", () => {
  it.each(["error", "timeout"])("saves the row and sends nothing (%s)", async (answer) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    store.answer = answer
    create.mockClear()
    const res = await POST(new NextRequest("http://localhost/api/contact", { method: "POST", body }))
    expect(res.status).toBe(200)
    expect(create).toHaveBeenCalledTimes(1)
    expect(sendEmail).not.toHaveBeenCalled()
  })
})
