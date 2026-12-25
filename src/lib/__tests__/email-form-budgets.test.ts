import { beforeEach, describe, expect, it, vi } from "vitest"

const { send } = vi.hoisted(() => ({ send: vi.fn(async () => ({})) }))
vi.mock("resend", () => ({ Resend: class { emails = { send } } }))

import {
  sendIdeaSubmissionNotification,
  sendJoinApplicationNotification,
  sendSpeakerApplicationNotification,
  sendVolunteerApplicationNotification,
} from "@/lib/email"

const APPLICANT = "applicant@example.com"
const who = { name: "Ada", email: APPLICANT }
type Allowed = { notice: boolean; confirmation: boolean }

const forms: [string, (allowed: Allowed) => Promise<boolean>][] = [
  ["speaker", (a) => sendSpeakerApplicationNotification({ ...who, topic: "T", category: "C" }, a)],
  ["idea", (a) => sendIdeaSubmissionNotification({ ...who, title: "T", stage: "IDEA" }, a)],
  ["join", (a) => sendJoinApplicationNotification(who, a)],
  ["volunteer", (a) => sendVolunteerApplicationNotification({ ...who, role: "OTHER" }, a)],
]

const recipients = () => (send.mock.calls as unknown as [{ to: string[] }][]).map(([mail]) => mail.to[0])

beforeEach(() => {
  send.mockClear()
  vi.stubEnv("RESEND_API_KEY", "test")
})

describe.each(forms)("%s form mail", (_name, deliver) => {
  it("sends each of the two only when its budget allows", async () => {
    await deliver({ notice: true, confirmation: false })
    expect(recipients()).toHaveLength(1)
    expect(recipients()).not.toContain(APPLICANT)

    send.mockClear()
    await deliver({ notice: false, confirmation: true })
    expect(recipients()).toEqual([APPLICANT])
  })
})
