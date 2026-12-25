// Partner applications hold organisations' contact details. Only the public
// write route, the admin pages and API, and the purge cron may touch the
// table: a new reader anywhere else (a public page, a feed, the MCP) fails here.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SRC = fileURLToPath(new URL("../../../", import.meta.url))
const SKIP_DIRS = new Set(["__tests__", "generated", "node_modules"])

const ALLOWED = [
  "app/admin/partners/[id]/page.tsx",
  "app/admin/partners/page.tsx",
  "app/api/admin/partners/[id]/route.ts",
  "app/api/cron/purge-partner-applications/route.ts",
  "app/api/impact-lab/partners/route.ts",
  // Dashboard and menu counts; admin-only by role (partners-waiting.test.ts).
  "components/admin/ui/partners-waiting.ts",
]

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return SKIP_DIRS.has(name) ? [] : sources(full)
    return /\.(ts|tsx)$/.test(name) ? [full] : []
  })
}

describe("impact_lab_partner_applications access", () => {
  it("is read or written only by the admin, API and cron files", { timeout: 30_000 }, () => {
    const users = sources(SRC)
      .filter((file) => /impactLabPartnerApplication|impact_lab_partner_applications/.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file).replace(/\\/g, "/"))
      .sort()
    expect(users).toEqual(ALLOWED)
  })
})
