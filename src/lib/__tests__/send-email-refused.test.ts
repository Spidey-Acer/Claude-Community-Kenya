// sendEmail: Resend reports a refused mail in `error` and does not throw.

import { describe, expect, it, vi } from "vitest"

const send = vi.hoisted(() => vi.fn())
const audit = vi.hoisted(() => vi.fn())
vi.mock("@/lib/audit-log", () => ({ logAudit: audit, SYSTEM_USER_ID: "system" }))
vi.mock("resend", () => ({
  Resend: class {
    emails = { send }
  },
}))

describe("sendEmail", () => {
  it("is false when the service refuses the mail, true when it takes it", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key")
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { sendEmail } = await import("@/lib/email")
    const mail = { to: "amina@example.test", subject: "s", html: "<p>h</p>" }

    send.mockResolvedValueOnce({ data: null, error: { name: "daily_quota_exceeded", message: "quota" } })
    expect(await sendEmail(mail)).toBe(false)

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    send.mockResolvedValueOnce({ data: null, error: { name: "daily_quota_exceeded", message: "amina@example.test" } })
    send.mockResolvedValueOnce({ data: null, error: { name: "daily_quota_exceeded", message: "quota" } })
    await sendEmail(mail)
    await sendEmail(mail)
    // Three refusals today: one audit entry, without the address.
    expect(audit).toHaveBeenCalledTimes(1)
    expect(audit.mock.calls[0][0]).toMatchObject({ action: "REJECT", entity: "Mail", changes: { reason: "daily_quota_exceeded" } })
    expect(JSON.stringify([audit.mock.calls, warn.mock.calls])).not.toContain("amina@")

    send.mockResolvedValueOnce({ data: { id: "m1" }, error: null })
    expect(await sendEmail(mail)).toBe(true)
  })
})
