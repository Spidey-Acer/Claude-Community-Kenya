import { describe, it, expect, vi, afterEach } from "vitest"
import { sendApplicationReviewEmail } from "@/lib/email"
import { mailPreview } from "../mail-preview"

const provider = vi.hoisted(() => ({ send: vi.fn(async () => ({})) }))

// Nothing leaves the machine: the provider is replaced, and the mock transport only logs.
vi.mock("resend", () => ({
  Resend: class {
    emails = provider
  },
}))

afterEach(() => {
  vi.restoreAllMocks()
  provider.send.mockClear()
})

describe("mailPreview", () => {
  it.each(["speaker", "idea", "join", "volunteer", "demo"] as const)("matches the %s mail as it is sent", async (type) => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const log = vi.spyOn(console, "log").mockImplementation(() => {})
    for (const status of ["approved", "rejected"] as const) {
      log.mockClear()
      provider.send.mockClear()
      await sendApplicationReviewEmail({ email: "a@example.test", name: "Amina", type, status, notes: "See you there" })
      // Whichever transport ran, its subject and text are in one of the two.
      const sent = [...log.mock.calls.flat(), ...provider.send.mock.calls.flat().map((m) => Object.values(m as object).join("\n"))]
        .join("\n")
        .replace(/\s+/g, " ")
      const preview = mailPreview(type, status, "Amina", "See you there")
      expect(sent).toContain(preview.subject)
      for (const line of preview.lines) expect(sent).toContain(line)
    }
  })
})
