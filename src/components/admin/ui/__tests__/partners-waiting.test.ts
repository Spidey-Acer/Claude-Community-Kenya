import { describe, expect, it, vi } from "vitest"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { countNewPartners, oldestNewPartners } from "../partners-waiting"

const count = vi.fn(async () => 2)
const findMany = vi.fn(async () => [])
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabPartnerApplication: { count: () => count(), findMany: () => findMany() } } }))

const can = (role: UserRole) => (r: Parameters<typeof hasPermission>[1], a: Parameters<typeof hasPermission>[2]) => hasPermission(role, r, a)

describe("partner applications in the admin shell", () => {
  it.each(["MODERATOR", "MEMBER"] as const)("%s reads nothing", async (role) => {
    expect(await countNewPartners(can(role))).toBe(0)
    expect(await oldestNewPartners(can(role), 5)).toEqual([])
    expect(count).not.toHaveBeenCalled()
    expect(findMany).not.toHaveBeenCalled()
  })
  it("an admin reads the count", async () => {
    expect(await countNewPartners(can("ADMIN"))).toBe(2)
  })
})
