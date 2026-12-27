import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it, vi } from "vitest"
import { settle } from "../settle"

describe("dashboard panels", () => {
  it("turns a failed query into a failed panel, not a thrown page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(settle(Promise.reject(new Error("down")))).resolves.toEqual({ ok: false })
    await expect(settle(Promise.resolve(1))).resolves.toEqual({ ok: true, value: 1 })
  })

  it("settles every query the page makes", () => {
    const page = readFileSync(fileURLToPath(new URL("../../../../app/admin/page.tsx", import.meta.url)), "utf8")
    for (const call of ["getWaiting(", "getSeason(", "getCommunity(", "getLabs(", "getActivity(", "getLog("]) expect(page).toContain(`settle(${call}`)
  })
})
