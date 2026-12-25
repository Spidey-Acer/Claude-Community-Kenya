import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), SYSTEM_USER_ID: "system" }))

import { allowFormMails } from "@/lib/rate-limit"

const from = (address: string) =>
  new NextRequest("http://localhost/x", { method: "POST", headers: { "x-vercel-forwarded-for": address } })

describe("confirmations to one recipient", () => {
  it("stop at 2 a day, from any address, however the email is typed; the team's notice still goes", async () => {
    const first = await allowFormMails(from("192.0.2.1"), "person@example.com")
    const second = await allowFormMails(from("192.0.2.2"), "  Person@Example.com ")
    const third = await allowFormMails(from("192.0.2.3"), "PERSON@example.com")
    expect([first, second, third].map((mail) => mail.confirmation)).toEqual([true, true, false])
    expect(third.notice).toBe(true)
  })

  it("leave the address budget untouched once a recipient is spent", async () => {
    const address = "192.0.2.4"
    for (let i = 0; i < 60; i++) await allowFormMails(from(address), "flooded@example.com")
    for (let i = 0; i < 38; i++) {
      expect((await allowFormMails(from(address), `other${i}@example.com`)).confirmation).toBe(true)
    }
  })
})
