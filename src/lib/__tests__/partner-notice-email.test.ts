// The team notice for a new partner application (D3) carries the organisation,
// the sector and a link to the admin page, and nothing about the person.

import { describe, expect, it } from "vitest"
import { APP_URL, partnerApplicationNoticeEmail } from "../email"

const NOTICE = { id: "app_123", orgName: "Coast <Clinic> & Co", sectorLabel: "Hospital or health facility" }

describe("partnerApplicationNoticeEmail", () => {
  it("names the organisation and sector and links to the admin page", () => {
    const { subject, html } = partnerApplicationNoticeEmail(NOTICE)
    expect(subject).toBe("New Impact Lab partner application: Coast <Clinic> & Co")
    expect(html).toContain("Coast &lt;Clinic&gt; &amp; Co")
    expect(html).toContain("Hospital or health facility")
    expect(html).toContain(`${APP_URL}/admin/partners/app_123`)
  })

  it("holds no email address, phone number or problem text", () => {
    const { subject, html } = partnerApplicationNoticeEmail(NOTICE)
    const text = `${subject}\n${html}`
    expect(text).not.toMatch(/[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}/i)
    expect(text).not.toMatch(/\+?\d[\d\s-]{8,}/)
    expect(text).not.toMatch(/mailto:|tel:/i)
  })

  it("keeps a long organisation name out of the subject past 100 characters", () => {
    const { subject } = partnerApplicationNoticeEmail({ ...NOTICE, orgName: "x".repeat(120) })
    expect(subject).toBe(`New Impact Lab partner application: ${"x".repeat(100)}`)
  })
})
