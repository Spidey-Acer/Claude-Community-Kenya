import { afterEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { logAudit } = vi.hoisted(() => ({ logAudit: vi.fn() }))
vi.mock("@/lib/audit-log", () => ({ logAudit, SYSTEM_USER_ID: "system" }))

import { allowPublicFormMail } from "@/lib/rate-limit"

const from = (address: string) =>
  new NextRequest("http://localhost/x", { method: "POST", headers: { "x-vercel-forwarded-for": address } })

afterEach(() => vi.restoreAllMocks())

async function sent(kind: "notice" | "confirmation", address: string, tries: number) {
  let count = 0
  for (let i = 0; i < tries; i++) if (await allowPublicFormMail(from(address), kind)) count++
  return count
}

// One run of the day: the counts carry from each step to the next.
describe("the daily budgets for mail from public forms", () => {
  it("stops one address at 40, keeps the two budgets apart and names the spent one once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)

    expect(await sent("confirmation", "192.0.2.1", 60)).toBe(40)
    expect(await sent("confirmation", "192.0.2.2", 40)).toBe(40)
    expect(warn).not.toHaveBeenCalled()

    // 20 of the 100 are left, so the first address did not use more than its 40.
    expect(await sent("confirmation", "192.0.2.3", 25)).toBe(20)
    expect(await sent("confirmation", "192.0.2.4", 5)).toBe(0)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain("confirmation")
    expect(logAudit).toHaveBeenCalledTimes(1)
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ changes: { budget: "confirmation", limit: 100 } }),
    )

    expect(await sent("notice", "192.0.2.1", 60)).toBe(40)
  })
})
