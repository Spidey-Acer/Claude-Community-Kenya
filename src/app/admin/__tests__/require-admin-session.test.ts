// Every server-rendered admin page must call requireAdminSession() as the
// first statement of its default export. src/app/admin/layout.tsx renders
// children when there is no session (so /admin/login gets a clean layout), and
// the proxy accepts any token that decodes, so without this line a session
// ended by a credential change could still read admin data. /admin/login is
// the one exemption; client pages ("use client") cannot redirect on the server
// and read their data through admin API routes, which check auth themselves.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const ADMIN_DIR = fileURLToPath(new URL("..", import.meta.url))
const EXEMPT = new Set(["login/page.tsx"])

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return name === "__tests__" ? [] : pages(full)
    return name === "page.tsx" ? [full] : []
  })
}

const serverPages = pages(ADMIN_DIR)
  .map((full) => ({ rel: relative(ADMIN_DIR, full).replace(/\\/g, "/"), src: readFileSync(full, "utf8") }))
  .filter(({ rel, src }) => !EXEMPT.has(rel) && !/^\s*["']use client["']/.test(src))

// Default export, its parameter list (no parentheses inside it in this repo),
// then the body's first statement.
const GUARDED =
  /export default async function\s*\w*\s*\([^)]*\)\s*(?::[^{]+)?\{\s*await requireAdminSession\(\)/

describe("admin server pages call requireAdminSession() first", () => {
  it("finds the admin pages", () => {
    expect(serverPages.length).toBeGreaterThan(25)
  })

  it.each(serverPages.map((p) => [p.rel, p.src]))("%s", (_rel, src) => {
    expect(src).toMatch(GUARDED)
  })
})
