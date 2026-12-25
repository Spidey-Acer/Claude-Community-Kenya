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

function forAudit(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(forAudit)
  if (typeof value !== "string" || value.length <= AUDIT_TEXT_LIMIT) return value ?? null
  // Never end on half a surrogate pair: the database refuses it in JSON.
  const text = value.slice(0, AUDIT_TEXT_LIMIT).replace(/[\uD800-\uDBFF]$/, "")
  return { text, length: value.length }
}

/**
 * The fields an edit changes, each as { old, new }, or undefined if none do.
 * Only the keys being saved are read, so nothing else of the record is copied.
 */
export function changedFields(before: object, saved: object): Record<string, unknown> | undefined {
  const old = before as Record<string, unknown>
  const changes = Object.entries(saved)
    .filter(([key, value]) => value !== undefined && JSON.stringify(value) !== JSON.stringify(old[key] ?? null))
    .map(([key, value]) => [key, { old: forAudit(old[key]), new: forAudit(value) }])
  return changes.length ? Object.fromEntries(changes) : undefined
}

export async function recordAudit(
  actor: Actor,
  entry: Pick<AuditLogEntry, "action" | "entity" | "entityId" | "changes">,
  db: Db,
  options: AdminOptions,
): Promise<void> {
  const { id, name, email, ...metadata } = actor
  const full: AuditLogEntry = { userId: id, userName: name, userEmail: email, ...entry, ...metadata }
  if (options.auditInTransaction) await writeAudit(full, db)
  else await logAudit(full)
}
