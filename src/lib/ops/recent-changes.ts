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

/** Keys whose text values describe the record, not a person. */
const SAFE_TEXT_KEYS = new Set([
  "status", "role", "action", "kind", "mode", "type", "cohort", "visibility",
  "slug", "title", "eventTitle", "trackKey", "field", "fields",
])
const ID_KEY = /(^id|Id|Ids)$/
const ID_VALUE = /^[A-Za-z0-9_-]{1,64}$/
const FIELD_NAME = /^[A-Za-z0-9_-]{1,64}$/
/** An email, a link or a run of digits long enough to be a phone number. */
const CONTACT = /@|:\/\/|\d[\d\s()-]{6,}\d/
const SECRET_KEY = /password|token|secret|phone|email|address/i

function isSafe(key: string, value: unknown): boolean {
  if (SECRET_KEY.test(key)) return false
  if (value === null || typeof value === "boolean") return true
  if (typeof value === "number") return Math.abs(value) < 1_000_000
  if (typeof value !== "string") return false
  if (ID_KEY.test(key)) return ID_VALUE.test(value)
  return SAFE_TEXT_KEYS.has(key) && value.length <= 200 && !CONTACT.test(value)
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

export function redactChanges(changes: unknown, prefix = "", depth = 0): ChangedField[] {
  if (!isRecord(changes)) return []
  return Object.entries(changes).flatMap(([key, value]): ChangedField[] => {
    if (!FIELD_NAME.test(key)) return [{ field: `${prefix}(hidden)`, hidden: true }]
    const field = `${prefix}${key}`
    if (isRecord(value) && "from" in value && "to" in value) {
      return isSafe(key, value.from) && isSafe(key, value.to)
        ? [{ field, from: value.from, to: value.to }]
        : [{ field, hidden: true }]
    }
    if (isRecord(value) && depth < 2 && !SECRET_KEY.test(key)) {
      return redactChanges(value, `${field}.`, depth + 1)
    }
    const safe = Array.isArray(value) ? value.every((item) => isSafe(key, item)) : isSafe(key, value)
    return safe ? [{ field, value }] : [{ field, hidden: true }]
  })
}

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
      person: { id: row.userId, name: row.userName && !CONTACT.test(row.userName) ? row.userName : null },
      action: row.action,
      kind: row.entity,
      recordId: row.entityId && /^[A-Za-z0-9_.,-]{1,200}$/.test(row.entityId) ? row.entityId : null,
      changes: redactChanges(row.changes),
    })),
    nextCursor: rows.length > limit ? page[page.length - 1].id : null,
  }
}
