import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "PUBLISH"
  | "CORRECT"
  | "LOGIN"
  | "LOGOUT"
  | "REGISTER"
  | "APPROVE"
  | "REJECT"
  | "RECEIVE"
  | "EXPORT"
  | "KARIBU_COMPLETED"
  | "KARIBU_SKIPPED"
  | "KARIBU_SKIP_NOOP"

export interface AuditLogEntry {
  userId: string
  action: AuditAction
  entity: string
  entityId?: string
  changes?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  userName?: string
  userEmail?: string
}

/**
 * Write an audit entry through `db`, which may be a transaction. Throws on
 * failure, so the change it records rolls back with it.
 */
export async function writeAudit(
  entry: AuditLogEntry,
  db: Pick<Prisma.TransactionClient, "auditLog">,
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: entry.userId,
      userName: entry.userName || null,
      userEmail: entry.userEmail || null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId || null,
      changes: entry.changes
        ? JSON.parse(JSON.stringify(entry.changes))
        : undefined,
      ipAddress: entry.ipAddress || null,
      userAgent: entry.userAgent || null,
    },
  })
}

/**
 * Log an action to the audit log.
 * Non-blocking — errors are caught and logged but never fail the main operation.
 * If an entry's details cannot be saved, the entry is saved without them.
 */
export async function logAudit(entry: AuditLogEntry): Promise<void> {
  try {
    await writeAudit(entry, prisma)
  } catch (error) {
    console.error("[AuditLog] Failed to log audit entry:", error)
    if (!entry.changes) return
    try {
      await writeAudit({ ...entry, changes: { detailsNotStored: true } }, prisma)
    } catch (retryError) {
      console.error("[AuditLog] Failed to log audit entry without its details:", retryError)
    }
  }
}

export function getRequestMetadata(request: Request): {
  ipAddress: string | undefined
  userAgent: string | undefined
} {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      undefined,
    userAgent: request.headers.get("user-agent") || undefined,
  }
}

export const SYSTEM_USER_ID = "system"

export function extractUserDetails(user: {
  id?: string
  name?: string
  email?: string
  firstName?: string
  lastName?: string
}): { id: string; name: string; email: string } {
  const id = user?.id || "unknown"
  const name =
    user?.firstName && user?.lastName
      ? `${user.firstName} ${user.lastName}`
      : user?.name || "Unknown User"
  const email = user?.email || ""
  return { id, name, email }
}
