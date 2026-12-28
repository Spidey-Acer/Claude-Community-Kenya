// The one migration of this work: what it adds, and that it gives up rather
// than queue behind a busy table.

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const sql = readFileSync("prisma/migrations/20261228120000_guest_login/migration.sql", "utf8")
const statements = sql.replace(/--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean)

describe("the guest login migration", () => {
  it("sets a lock timeout before anything else", () => {
    expect(statements[0]).toBe("SET lock_timeout = '3s'")
  })

  it.each([
    'ALTER TABLE "users" ADD COLUMN "emailConfirmedAt" TIMESTAMP(3)',
    'ALTER TABLE "impact_lab_match_runs" ADD COLUMN "submissionsOpenAt" TIMESTAMP(3)',
    'ALTER TABLE "impact_lab_participants" ADD COLUMN "entryKey" TEXT',
  ])("adds %s", (statement) => {
    expect(statements).toContain(statement)
  })

  it("is matched by the schema", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8")
    const model = /model ImpactLabParticipant \{[\s\S]*?\n\}/.exec(schema)![0]
    expect(model).toMatch(/\bentryKey\s+String\?/)
  })
})
