import { expect, it, vi } from "vitest"

const sent = vi.hoisted(() => [] as { html: string; text: string }[])
vi.mock("resend", () => ({ Resend: class { emails = { send: async (mail: { html: string; text: string }) => void sent.push(mail) } } }))

it("greets a person whose name is stored encoded, escaped once", async () => {
  vi.stubEnv("RESEND_API_KEY", "test")
  const { sendApplicationReviewEmail } = await import("@/lib/email")
  await sendApplicationReviewEmail({ email: "a@example.test", name: "Ng&#x27;ang&#x27;a &lt;A&gt;", type: "join", status: "approved" })
  expect(sent[0].html).toContain("Hi Ng&#x27;ang&#x27;a &lt;A&gt;,")
  expect(sent[0].text).toContain("Hi Ng'ang'a <A>,")
  vi.unstubAllEnvs()
})
