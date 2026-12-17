import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { PUBLIC_STATIC_PHOTOS, SAME_PHOTO_GROUPS } from "@/components/karibu/photos"
import { prisma } from "@/lib/prisma"
import HiddenPhotosPage from "../page"

vi.mock("@/lib/auth-helpers", () => ({ requireAdminSession: vi.fn() }))
vi.mock("@/auth", () => ({ auth: async () => ({ user: { role: "ADMIN" } }) }))
vi.mock("@/lib/rbac", () => ({ hasPermission: () => true }))
vi.mock("@/lib/prisma", () => ({ prisma: { hiddenPhoto: { findMany: vi.fn() } } }))
vi.mock("@/components/admin/AdminHeader", () => ({ AdminHeader: () => null }))
vi.mock("../HiddenPhotoToggle", () => ({
  HiddenPhotoToggle: ({ hidden }: { hidden: boolean }) => hidden ? "Show this photo" : "Hide this photo",
}))

async function pageWithHides(...paths: string[]) {
  vi.mocked(prisma.hiddenPhoto.findMany).mockResolvedValueOnce(paths.map((src) => ({ src })) as never)
  return renderToStaticMarkup(await HiddenPhotosPage())
}

describe("photo removal groups in the admin list", () => {
  it("names the other frames before the admin hides a photo", async () => {
    const html = await pageWithHides()
    expect(html).toContain("Hides together with health-lab-discussion, health-lab-aisle")
    expect(html).toContain("Hides together with 2026-09-19-fable-build-day/03")
    expect(html).toContain("Hides together with 2026-09-19-fable-build-day/02")
  })

  it("counts inherited hides and offers Show only on the direct record", async () => {
    const first = SAME_PHOTO_GROUPS[0][0]
    const html = await pageWithHides(first)
    expect(html).toContain("3 hidden of " + PUBLIC_STATIC_PHOTOS.length)
    expect(html).toContain("Hidden by health-lab-collaboration")
    expect(html.match(/Show this photo/g)).toHaveLength(1)
    expect(html.match(/Hide this photo/g)).toHaveLength(PUBLIC_STATIC_PHOTOS.length - 3)
  })

  it("counts a retired filename once and avoids a misleading Show button", async () => {
    const html = await pageWithHides("/images/community/mombasa-2.webp")
    expect(html).toContain("1 hidden of " + PUBLIC_STATIC_PHOTOS.length)
    expect(html).toContain("Hidden under the retired name mombasa-2")
    expect(html).not.toContain("Show this photo")
  })
})
