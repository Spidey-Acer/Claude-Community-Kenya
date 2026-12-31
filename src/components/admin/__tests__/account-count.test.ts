import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { AdminUserManager } from "@/components/admin/AdminUserManager"

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }))

const user = (id: string, role: string) => ({ id, firstName: "A", lastName: id, email: `${id}@example.test`, role, active: true, emailVerified: true, lastLogin: null, createdAt: "2026-01-01T00:00:00Z" })

it("counts every account as an account, and the admins apart", () => {
  const markup = renderToStaticMarkup(createElement(AdminUserManager, { initialUsers: [user("a", "SUPER_ADMIN"), user("b", "ADMIN"), user("c", "MEMBER")], currentUserId: "a" }))
  expect(markup).toContain("3 accounts, 2 admins")
  expect(markup).not.toContain("admin users")
})
