import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AdminUserManager } from "../AdminUserManager"

const zone = process.env.TZ
afterEach(() => {
  // Assigning undefined would set the text "undefined".
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

const user = { id: "u", firstName: "Made", lastName: "Up", email: "u@example.test", role: "MEMBER", active: true, emailVerified: true, lastLogin: "2026-12-27T22:30:00.000Z", createdAt: "2026-01-01T00:00:00.000Z" }

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

// The server runs in UTC and the browser in Nairobi: both must write the same day.
describe("the last sign-in date", () => {
  it.each(["UTC", "Africa/Nairobi", "America/New_York"])("is the Nairobi day when the machine is in %s", (tz) => {
    process.env.TZ = tz
    const out = renderToStaticMarkup(createElement(AdminUserManager, { initialUsers: [user], currentUserId: "me" }))
    expect(out).toContain("28 December 2026")
  })
})
