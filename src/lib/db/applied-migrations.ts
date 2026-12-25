import { prisma } from "@/lib/prisma"
import type { AppliedMigration } from "@/lib/db/migrations"

interface MigrationRow {
  migration_name: string
  checksum: string
  finished_at: Date | null
  rolled_back_at: Date | null
}

/** The rows of `_prisma_migrations`, or null when the table does not exist. */
export async function readApplied(): Promise<AppliedMigration[] | null> {
  try {
    const rows = await prisma.$queryRaw<MigrationRow[]>`
      SELECT migration_name, checksum, finished_at, rolled_back_at
      FROM "_prisma_migrations"
      ORDER BY started_at ASC`
    return rows.map((r) => ({
      name: r.migration_name,
      checksum: r.checksum,
      finishedAt: r.finished_at,
      rolledBackAt: r.rolled_back_at,
    }))
  } catch (error) {
    // 42P01: relation does not exist. Prisma has never run here; report it,
    // do not create the table behind Prisma's back.
    if (error instanceof Error && /42P01|does not exist/.test(error.message)) return null
    throw error
  }
}
