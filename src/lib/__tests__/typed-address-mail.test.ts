// Six mails go to an address somebody only typed. They carry nothing else that
// was typed, so a stranger cannot put a message of their own in our mail.
import { expect, it, vi } from "vitest"
import * as email from "@/lib/email"

interface Mail { to: string[]; subject: string; html: string; text: string }
const sent = vi.hoisted(() => {
  process.env.RESEND_API_KEY = "test"
  return [] as Mail[]
})
vi.mock("resend", () => ({ Resend: class { emails = { send: async (mail: Mail) => void sent.push(mail) } } }))

const to = "typed@example.test"
const MARK = "ZZMARK"

it.each([
  ["speaker", () => email.sendSpeakerApplicationNotification({ name: MARK, email: to, topic: MARK, category: "OTHER" })],
  ["idea", () => email.sendIdeaSubmissionNotification({ name: MARK, email: to, title: MARK, stage: "IDEA" })],
  ["join", () => email.sendJoinApplicationNotification({ name: MARK, email: to })],
  ["volunteer", () => email.sendVolunteerApplicationNotification({ name: MARK, email: to, role: "OTHER" })],
  ["verification", () => email.sendEmailVerificationEmail({ to, firstName: MARK, verifyUrl: "https://example.test/v", expiresInHours: 24 })],
  ["password reset", () => email.sendPasswordResetEmail({ to, firstName: MARK, resetUrl: "https://example.test/r", expiresInMinutes: 30 })],
])("the %s mail to the typed address carries no typed text", async (_, send) => {
  sent.length = 0
  await send()
  const mail = sent.find((m) => m.to.includes(to))!
  expect(`${mail.subject}\n${mail.html}\n${mail.text}`).not.toContain(MARK)
  expect(mail.text).toContain("Hi there,")
  // The team's own notice still says who wrote.
  for (const notice of sent.filter((m) => !m.to.includes(to))) expect(notice.html).toContain(MARK)
})
