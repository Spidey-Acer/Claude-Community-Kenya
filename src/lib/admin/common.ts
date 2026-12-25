/**
 * Shared by the admin rules in this folder, which the admin routes call and
 * other surfaces can reuse. Callers do sign-in, permission, CSRF and limits
 * first: nothing here checks who may act.
 */
import { z } from "zod"
import type { Prisma } from "@/generated/prisma/client"
import { getRequestMetadata, logAudit, writeAudit, type AuditLogEntry } from "@/lib/audit-log"

/**
 * For text that has just been cleaned: it must still be `min` long, so markup
 * that cleans down to nothing is refused. The value is left as it is.
 */
export function stillAtLeast(min: number) {
  return z.string().superRefine((value, ctx) => {
    if (value.trim().length < min) {
      ctx.addIssue({ code: "too_small", origin: "string", minimum: min, inclusive: true, input: value })
    }
  })
}

/** For an edit: left out stays left out (Prisma skips it); null or "" clears. */
export function clearable(schema: z.ZodString, clean: (value: string) => string) {
  return z
    .preprocess(v => (v === "" ? null : v), schema.nullable().optional())
    .transform(v => (v ? clean(v) : v))
    .optional()
}

/** The plain client or an open transaction. */
export type Db = Prisma.TransactionClient

/** The person acting, as the audit log records them. */
export interface Actor {
  id: string
  name: string
  email: string
  ipAddress?: string
  userAgent?: string
}

export interface AdminOptions {
  /**
   * Write the audit entry through `db`, and throw if it fails, so it commits
   * or rolls back with the change. Left out, the entry is written on its own
   * and a failure is only logged.
   */
  auditInTransaction?: boolean
}

export type Saved<T> = { ok: true; record: T }
export type NotFound = { ok: false; reason: "not_found" }

export function actorFrom(user: { id: string; name: string; email: string }, request: Request): Actor {
  return { id: user.id, name: user.name, email: user.email, ...getRequestMetadata(request) }
}

const AUDIT_TEXT_LIMIT = 2000

/**
 * Every string in `value`, nested ones included, with unpaired surrogates
 * replaced: the database refuses them in JSON. Anything else is left as it is.
 */
export function wellFormed<T>(value: T): T {
  if (typeof value === "string") return value.replace(/\p{Surrogate}/gu, "\uFFFD") as T
  if (Array.isArray(value)) return value.map(wellFormed) as T
  if (value === null || typeof value !== "object" || value instanceof Date) return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, wellFormed(item)])) as T
}

/** `value` as the audit log stores it: well formed, with long text cut. */
function forAudit(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(forAudit)
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, forAudit(item)]))
  }
  if (typeof value !== "string") return value
  const whole = wellFormed(value)
  if (whole.length <= AUDIT_TEXT_LIMIT) return whole
  // Never end on half a surrogate pair.
  const text = whole.slice(0, AUDIT_TEXT_LIMIT).replace(/[\uD800-\uDBFF]$/, "")
  return { text, length: whole.length }
}

/**
 * The fields an edit changes, each as { old, new }, or undefined if none do.
 * Only the keys being saved are read, so nothing else of the record is copied.
 */
export function changedFields(before: object, saved: object): Record<string, unknown> | undefined {
  const old = before as Record<string, unknown>
  const changes = Object.entries(saved)
    .filter(([key, value]) => value !== undefined && JSON.stringify(value) !== JSON.stringify(old[key] ?? null))
    .map(([key, value]) => [key, { old: old[key] ?? null, new: value }])
  return changes.length ? Object.fromEntries(changes) : undefined
}

export async function recordAudit(
  actor: Actor,
  entry: Pick<AuditLogEntry, "action" | "entity" | "entityId" | "changes">,
  db: Db,
  options: AdminOptions,
): Promise<void> {
  const { id, name, email, ...metadata } = actor
  const changes = entry.changes && (forAudit(entry.changes) as Record<string, unknown>)
  const full: AuditLogEntry = { userId: id, userName: name, userEmail: email, ...entry, changes, ...metadata }
  if (options.auditInTransaction) await writeAudit(full, db)
  else await logAudit(full)
}
