/**
 * Shared by the admin rules in this folder, which the admin routes call and
 * other surfaces can reuse. Callers do sign-in, permission, CSRF and limits
 * first: nothing here checks who may act.
 */
import type { Prisma } from "@/generated/prisma/client"
import { getRequestMetadata, logAudit, writeAudit, type AuditLogEntry } from "@/lib/audit-log"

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
