/**
 * Give every team in a cohort's final run a unique name.
 *
 * Built for the Health Lab (28 Nov 2026), which reached results with four
 * pairs of teams sharing a name. Publishing now refuses while any name is
 * shared (see `publish-readiness.ts`); this is the fix for a run that already
 * has them. The first team (in run order) keeps each name; every later
 * holder takes the next free number in the same base, e.g. the second
 * "Clinical and staffing 1" becomes "Clinical and staffing 3".
 *
 * Only `result.teams[].name` changes. Ids, members, tracks, tables, scores,
 * submissions and reviews are untouched, because all of them are keyed by
 * team id, not name.
 *
 * Dry-run by default: prints the duplicates and the renames it would make.
 *
 *   DATABASE_URL="postgres://..." npm run dedupe:team-names -- --cohort impact-lab-health-nairobi-2026-11
 *   DATABASE_URL="postgres://..." npm run dedupe:team-names -- --cohort impact-lab-health-nairobi-2026-11 --apply
 *
 * Refuses on a run whose results are already published: what people were
 * emailed is frozen, and renaming underneath it would make the admin screens
 * disagree with the email.
 */

import { PrismaClient } from "../src/generated/prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { dedupeTeamNames, findDuplicateTeamNames } from "../src/lib/impact-lab/teams/team-names"

/**
 * The run's teams, or null when the JSON is not the expected shape. Same
 * guard as `extractFrozenTeams` in member.ts, kept local so this script does
 * not pull in the app's auth and Next modules.
 */
function frozenTeams(result: unknown): { id: string; name: string }[] | null {
  if (typeof result !== "object" || result === null) return null
  const teams = (result as { teams?: unknown }).teams
  if (!Array.isArray(teams)) return null
  const ok = teams.every(
    (t) =>
      typeof t === "object" && t !== null &&
      typeof (t as { id?: unknown }).id === "string" &&
      typeof (t as { name?: unknown }).name === "string"
  )
  return ok ? (teams as { id: string; name: string }[]) : null
}

function flagValue(name: string): string | null {
  const i = process.argv.indexOf(name)
  return i !== -1 ? (process.argv[i + 1] ?? null) : null
}

const cohort = flagValue("--cohort")
const apply = process.argv.includes("--apply")

if (!cohort) {
  console.error("Missing --cohort.\n\nUsage: npm run dedupe:team-names -- --cohort <slug> [--apply]")
  process.exit(1)
}

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error(
      'DATABASE_URL is not set. Run with the target database URL, e.g.\n  DATABASE_URL="postgres://..." npm run dedupe:team-names -- --cohort <slug>'
    )
    process.exitCode = 1
    return
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2 }) })
  try {
    await run(prisma)
  } finally {
    await prisma.$disconnect()
  }
}

async function run(prisma: PrismaClient) {
  const found = await prisma.impactLabMatchRun.findFirst({
    where: { cohort: cohort!, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  })
  if (!found) {
    console.error(`No final run for cohort "${cohort}".`)
    process.exitCode = 1
    return
  }
  const runId = found.id

  // Read, decide and write under the same row lock the admin routes take,
  // so a track switch or an organiser edit cannot land in between.
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM impact_lab_match_runs WHERE id = ${runId} FOR UPDATE`
    const run = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: { result: true, resultsPublishedAt: true },
    })
    if (!run) return { status: "missing" as const }
    if (run.resultsPublishedAt) return { status: "published" as const }

    const teams = frozenTeams(run.result)
    if (!teams) return { status: "no_teams" as const }

    const duplicates = findDuplicateTeamNames(teams)
    const { teams: renamed, renames } = dedupeTeamNames(teams)

    if (apply && renames.length > 0) {
      await tx.impactLabMatchRun.update({
        where: { id: runId },
        data: { result: JSON.parse(JSON.stringify({ ...(run.result as object), teams: renamed })) },
      })
    }
    return { status: "ok" as const, duplicates, renames }
  })

  if (outcome.status === "missing") {
    console.error("Run disappeared while reading it.")
    process.exitCode = 1
    return
  }
  if (outcome.status === "published") {
    console.error(`Results for "${cohort}" are already published. Team names are frozen with them; not renaming.`)
    process.exitCode = 1
    return
  }
  if (outcome.status === "no_teams") {
    console.error("This run has no frozen teams.")
    process.exitCode = 1
    return
  }

  console.log(`Run ${runId} (${cohort})`)
  if (outcome.duplicates.length === 0) {
    console.log("No shared team names. Nothing to do.")
    return
  }
  console.log("Shared names:")
  for (const d of outcome.duplicates) console.log(`  "${d.name}": ${d.teamIds.join(", ")}`)
  console.log(apply ? "Renamed:" : "Would rename (dry run, nothing written; add --apply):")
  for (const r of outcome.renames) console.log(`  ${r.teamId}: "${r.from}" -> "${r.to}"`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
