/**
 * Read only: the audit log, newest first, fit to show outside the database.
 *
 * Values are shown by allowlist. A field not known to be harmless is named but
 * its value is withheld. The actor's email, address and browser are never read.
 */
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

export const DEFAULT_LIMIT = 50
export const MAX_LIMIT = 100

export interface ChangeFilters {
  person?: string
  kind?: string
  from?: Date
  to?: Date
  cursor?: string
  limit?: number
}

export type ChangedField =
  | { field: string; value: unknown }
  | { field: string; from: unknown; to: unknown }
  | { field: string; hidden: true }

/*
 * The fields whose values are shown, by their full name, taken from what the
 * audit writes record today. A new field stays hidden until it is added here.
 */
/** Numbers, booleans and null only: text in one of these is hidden. */
const FLAG_FIELDS = new Set([
  "acknowledgeTies", "acknowledgeUnderJudged", "active", "allowUnscored", "batchSize",
  "checkedIn", "checkedInRecorded", "closeJudging", "collapsedTeamCount", "confirmNoWinners",
  "confirmPodium", "count", "created", "deleted", "discordMembers", "dropped",
  "droppedNoShowCount", "eventsHeld", "failed", "failedAt", "forced", "frozenTeamCount",
  "generated", "hidden", "imported", "isFinal", "isOpen", "judgeSignIn", "linkedinMembers",
  "lockRoster", "maxTeamSize", "movedCount", "newTeamCount", "numberTables", "ok",
  "photoRemoval", "placeUnassigned", "placedCount", "received", "recipients", "rematch",
  "remaining", "renameTeamsByTable.renamed", "renameTeamsByTable.tableOnly", "resourceCount",
  "sent", "stillUnassignedCount", "table", "teams", "test", "trimmedTeamCount", "unchanged",
  "unrankedTeams", "updated", "usedFallback", "whatsappMembers",
])
/** Fixed words, content titles and field names. */
const TEXT_FIELDS = new Set([
  "action", "addTeam.trackKey", "announcementMode", "audience", "by", "citiesActive", "cohort",
  "eventTitle", "experience", "field", "fields", "finals", "folder", "group", "intent", "kind",
  "mode", "result", "role", "status", "statusFrom", "statusTo", "submissionsCloseAt", "title",
  "type", "updatedFields", "websiteStatus",
])
/** Internal record ids. */
const ID_FIELDS = new Set([
  "addTeam.memberIds", "addTeam.teamId", "announcedTeamIds", "announcedTrackWinnerIds",
  "eventId", "move.fromTeamId", "move.participantId", "move.toTeamId", "onStage.teamId",
  "organisationId", "teamId", "teamIds",
])
const ID_VALUE = /^[A-Za-z0-9_-]{1,64}$/
const FIELD_NAME = /^[A-Za-z0-9_-]{1,64}$/
/** A date or date-time: digits and dashes that are not a phone number. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?$/
/** An email, a link or a run of digits long enough to be a phone number. */
const CONTACT = /@|:\/\/|\d[\d\s().-]{6,}\d/

function isSafe(field: string, value: unknown): boolean {
  const flag = FLAG_FIELDS.has(field)
  const text = TEXT_FIELDS.has(field)
  const id = ID_FIELDS.has(field)
  if (!flag && !text && !id) return false
  if (value === null || typeof value === "boolean") return true
  if (typeof value === "number") return Math.abs(value) < 1_000_000
  if (typeof value !== "string" || flag) return false
  if (field === "submissionsCloseAt") return ISO_DATE.test(value)
  if (CONTACT.test(value)) return false
  return id ? ID_VALUE.test(value) : value.length <= 200
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

export function redactChanges(changes: unknown, prefix = "", depth = 0): ChangedField[] {
  if (!isRecord(changes)) return []
  return Object.entries(changes).flatMap(([key, value]): ChangedField[] => {
    if (!FIELD_NAME.test(key)) return [{ field: `${prefix}(hidden)`, hidden: true }]
    const field = `${prefix}${key}`
    if (isRecord(value) && "from" in value && "to" in value) {
      return isSafe(field, value.from) && isSafe(field, value.to)
        ? [{ field, from: value.from, to: value.to }]
        : [{ field, hidden: true }]
    }
    if (isRecord(value) && depth < 2) return redactChanges(value, `${field}.`, depth + 1)
    const safe = Array.isArray(value)
      ? value.every((item) => isSafe(field, item)) && isSafe(field, null)
      : isSafe(field, value)
    return safe ? [{ field, value }] : [{ field, hidden: true }]
  })
}

/** An id column, or null when what it holds looks like contact details. */
const safeId = (value: string | null, shape: RegExp) =>
  value && shape.test(value) && !CONTACT.test(value) ? value : null

export async function getRecentChanges({ person, kind, from, to, cursor, limit = DEFAULT_LIMIT }: ChangeFilters) {
  const where: Prisma.AuditLogWhereInput = {
    ...(kind ? { entity: kind } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    ...(person
      ? { OR: [{ userId: person }, { userName: { contains: person, mode: "insensitive" as const } }] }
      : {}),
  }
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true, createdAt: true, userId: true, userName: true,
      action: true, entity: true, entityId: true, changes: true,
    },
  })
  const page = rows.slice(0, limit)
  return {
    items: page.map((row) => ({
      id: row.id,
      at: row.createdAt.toISOString(),
      person: { id: safeId(row.userId, ID_VALUE), name: row.userName && !CONTACT.test(row.userName) ? row.userName : null },
      action: row.action,
      kind: row.entity,
      recordId: safeId(row.entityId, /^[A-Za-z0-9_.,-]{1,200}$/),
      changes: redactChanges(row.changes),
    })),
    nextCursor: rows.length > limit ? page[page.length - 1].id : null,
  }
}
