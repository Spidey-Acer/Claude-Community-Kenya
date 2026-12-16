/**
 * Preview the November events by default. Pass --apply to insert missing slugs.
 * Existing rows, including edits made in /admin/events, are never updated.
 */
import { NOVEMBER_EVENTS } from "../../prisma/november-events"
import { requireDatabaseUrl } from "./db-target"

const apply = process.argv.includes("--apply")
requireDatabaseUrl()

async function main() {
  const { prisma } = await import("../../src/lib/prisma")
  try {
    const slugs = NOVEMBER_EVENTS.map((event) => event.slug)
    let creates: Set<string>
    if (apply) {
      // Let the unique slug constraint settle concurrent inserts. Report only
      // rows this statement actually created, even if the preview is stale.
      const inserted = await prisma.event.createManyAndReturn({
        data: NOVEMBER_EVENTS,
        skipDuplicates: true,
        select: { slug: true },
      })
      creates = new Set(inserted.map((row) => row.slug))
    } else {
      const existing = await prisma.event.findMany({
        where: { slug: { in: slugs } },
        select: { slug: true },
      })
      const known = new Set(existing.map((row) => row.slug))
      creates = new Set(slugs.filter((slug) => !known.has(slug)))
    }

    for (const event of NOVEMBER_EVENTS) {
      const action = creates.has(event.slug) ? "CREATE" : "SKIP (exists)"
      console.log(`${action}  ${event.slug}  ${event.title}`)
    }
    console.log(apply ? `Created ${creates.size}.` : `DRY RUN — ${creates.size} to create. No changes made.`)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
