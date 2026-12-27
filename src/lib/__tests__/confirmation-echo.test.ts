// The confirmation goes to whatever address was typed, so it repeats no free
// text a stranger could fill with an advert. The team's own mail keeps it.
import { expect, it, vi } from "vitest"

interface Mail { to: string[]; subject: string; html: string; text: string }
const sent = vi.hoisted(() => [] as Mail[])
vi.mock("resend", () => ({ Resend: class { emails = { send: async (mail: Mail) => void sent.push(mail) } } }))

const ADVERT = "Win big at bit.ly/3abc"

it.each(["speaker", "idea"] as const)("the %s confirmation carries no typed topic or title", async (kind) => {
  vi.stubEnv("RESEND_API_KEY", "test")
  sent.length = 0
  const email = await import("@/lib/email")
  const person = { name: "Wanjiru", email: "typed@example.test" }
  if (kind === "speaker") await email.sendSpeakerApplicationNotification({ ...person, topic: ADVERT, category: "OTHER" })
  else await email.sendIdeaSubmissionNotification({ ...person, title: ADVERT, stage: "IDEA" })

  const [toTyped, toTeam] = [true, false].map((typed) => sent.find((m) => m.to.includes(person.email) === typed)!)
  expect(`${toTyped.subject}\n${toTyped.html}\n${toTyped.text}`).not.toContain("bit.ly")
  expect(toTeam.subject).toContain(ADVERT)
  expect(toTeam.html).toContain(ADVERT)
  vi.unstubAllEnvs()
})
