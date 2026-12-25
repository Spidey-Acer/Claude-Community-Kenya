import { afterEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { logAudit } = vi.hoisted(() => ({ logAudit: vi.fn() }))
vi.mock("@/lib/audit-log", () => ({ logAudit, SYSTEM_USER_ID: "system" }))

import { allowPublicFormMail } from "@/lib/rate-limit"

const request = new NextRequest("http://localhost/x", { method: "POST" })

afterEach(() => vi.restoreAllMocks())

describe("the daily total for mail from public forms", () => {
  it("allows 200 mails, then none, and says so once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    for (let i = 0; i < 100; i++) expect(await allowPublicFormMail(request, 2)).toBe(true)
    expect(warn).not.toHaveBeenCalled()
    for (let i = 0; i < 5; i++) expect(await allowPublicFormMail(request, 1)).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(logAudit).toHaveBeenCalledTimes(1)
  })
})
