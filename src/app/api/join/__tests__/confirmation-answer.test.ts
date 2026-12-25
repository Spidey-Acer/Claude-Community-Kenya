// The four forms say whether a confirmation went, and never promise one that did not.
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { allowFormMails, row, existing } = vi.hoisted(() => ({
  allowFormMails: vi.fn(),
  row: vi.fn(async () => ({ id: "r1" })),
  existing: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    joinApplication: { findFirst: existing, create: row },
    speakerApplication: { create: row },
    ideaSubmission: { create: row },
    volunteerApplication: { create: row },
  },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: async () => null }))
vi.mock("@/lib/karibu/cookies", () => ({ getVisitorId: async () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
  RateLimits: { JOIN: {}, SPEAKER_APPLY: {}, IDEA_SUBMIT: {}, VOLUNTEER_APPLY: {} },
  allowFormMails,
}))
vi.mock("@/lib/email", () => ({
  sendJoinApplicationNotification: vi.fn(async () => true),
  sendSpeakerApplicationNotification: vi.fn(async () => true),
  sendIdeaSubmissionNotification: vi.fn(async () => true),
  sendVolunteerApplicationNotification: vi.fn(async () => true),
}))

import { POST as join } from "../route"
import { POST as speak } from "@/app/api/speakers/apply/route"
import { POST as idea } from "@/app/api/ideas/submit/route"
import { POST as volunteer } from "@/app/api/volunteer/apply/route"

const EMAIL = "ada@example.com"
const long = "A description long enough to pass every minimum length that these forms ask for."
const forms = [
  ["join", join, { name: "Ada Test", email: EMAIL, experience: long, interests: ["agents"], reason: long, heardFrom: "a friend" }],
  ["speaker", speak, { name: "Ada Test", email: EMAIL, topic: "Building with Claude", abstract: long, bio: long, category: "TECHNICAL" }],
  ["idea", idea, { title: "A project", description: long, stage: "IDEA", seekingRoles: ["DEVELOPER"], contactName: "Ada Test", contactEmail: EMAIL }],
  ["volunteer", volunteer, { name: "Ada Test", email: EMAIL, role: "MENTOR", city: "Nairobi", experience: long, availability: "weekends", motivation: long }],
] as const

async function submit(post: (typeof forms)[number][1], body: object) {
  const res = await post(new NextRequest("http://localhost/x", { method: "POST", body: JSON.stringify(body) }))
  return { status: res.status, ...(await res.json()) }
}

beforeEach(() => {
  vi.clearAllMocks()
  existing.mockResolvedValue(null)
})

describe.each(forms)("%s form", (_name, post, body) => {
  it.each([true, false])("passes the recipient and answers whether a confirmation went (%s)", async (sent) => {
    allowFormMails.mockResolvedValue({ notice: true, confirmation: sent })
    const answer = await submit(post, body)
    expect(answer.status).toBe(201)
    expect(allowFormMails).toHaveBeenCalledWith(expect.anything(), EMAIL)
    expect(answer.data.confirmationSent).toBe(sent)
    expect(row).toHaveBeenCalledTimes(1)
  })
})

describe("join answer", () => {
  it("promises an email only when one went", async () => {
    const body = forms[0][2]
    allowFormMails.mockResolvedValue({ notice: true, confirmation: true })
    expect((await submit(join, body)).message).toBe("We have your application. Check your email for next steps.")
    allowFormMails.mockResolvedValue({ notice: true, confirmation: false })
    expect((await submit(join, body)).message).toBe("We have your application.")
    existing.mockResolvedValue({ id: "old" })
    expect((await submit(join, body)).message).toBe("We have your application.")
  })
})
