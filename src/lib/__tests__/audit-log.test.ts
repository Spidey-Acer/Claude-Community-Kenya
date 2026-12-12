import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    auditLog: {
      create: vi.fn(),
    },
  },
}))

import { prisma } from "@/lib/prisma"
import {
  logAudit,
  getRequestMetadata,
  extractUserDetails,
  SYSTEM_USER_ID,
  type AuditLogEntry,
} from "@/lib/audit-log"

const mockCreate = vi.mocked(prisma.auditLog.create)

beforeEach(() => {
  vi.clearAllMocks()
})

describe("logAudit", () => {
  const baseEntry: AuditLogEntry = {
    userId: "user-1",
    action: "CREATE",
    entity: "BlogPost",
    entityId: "post-1",
    userName: "Amina",
    userEmail: "amina@example.com",
    ipAddress: "127.0.0.1",
    userAgent: "vitest",
  }

  it("calls prisma.auditLog.create with the right shape", async () => {
    mockCreate.mockResolvedValue(undefined as never)
    await logAudit(baseEntry)

    expect(mockCreate).toHaveBeenCalledOnce()
    const { data } = mockCreate.mock.calls[0][0]
    expect(data).toMatchObject({
      userId: "user-1",
      action: "CREATE",
      entity: "BlogPost",
      entityId: "post-1",
      userName: "Amina",
      userEmail: "amina@example.com",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    })
  })

  it("serializes changes through JSON roundtrip", async () => {
    mockCreate.mockResolvedValue(undefined as never)
    const changes = { title: { from: "Old", to: "New" } }
    await logAudit({ ...baseEntry, changes })

    const { data } = mockCreate.mock.calls[0][0]
    expect(data.changes).toEqual(changes)
  })

  it("passes null for optional fields when absent", async () => {
    mockCreate.mockResolvedValue(undefined as never)
    await logAudit({ userId: "u", action: "DELETE", entity: "Event" })

    const { data } = mockCreate.mock.calls[0][0]
    expect(data.entityId).toBeNull()
    expect(data.userName).toBeNull()
    expect(data.userEmail).toBeNull()
    expect(data.ipAddress).toBeNull()
    expect(data.userAgent).toBeNull()
  })

  it("swallows prisma errors — never throws", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mockCreate.mockRejectedValue(new Error("DB down"))

    await expect(logAudit(baseEntry)).resolves.toBeUndefined()
    expect(consoleSpy).toHaveBeenCalledWith(
      "[AuditLog] Failed to log audit entry:",
      expect.any(Error),
    )
    consoleSpy.mockRestore()
  })
})

describe("getRequestMetadata", () => {
  it("extracts the first IP from x-forwarded-for", () => {
    const req = new Request("http://localhost", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    })
    expect(getRequestMetadata(req).ipAddress).toBe("1.2.3.4")
  })

  it("falls back to x-real-ip when no x-forwarded-for", () => {
    const req = new Request("http://localhost", {
      headers: { "x-real-ip": "10.0.0.1" },
    })
    expect(getRequestMetadata(req).ipAddress).toBe("10.0.0.1")
  })

  it("returns undefined ip when neither header present", () => {
    const req = new Request("http://localhost")
    expect(getRequestMetadata(req).ipAddress).toBeUndefined()
  })

  it("extracts user-agent", () => {
    const req = new Request("http://localhost", {
      headers: { "user-agent": "Mozilla/5.0" },
    })
    expect(getRequestMetadata(req).userAgent).toBe("Mozilla/5.0")
  })

  it("returns undefined userAgent when header missing", () => {
    const req = new Request("http://localhost")
    expect(getRequestMetadata(req).userAgent).toBeUndefined()
  })
})

describe("extractUserDetails", () => {
  it("prefers firstName + lastName over name", () => {
    const result = extractUserDetails({
      id: "u1",
      firstName: "Amina",
      lastName: "Ochieng",
      name: "Display Name",
    })
    expect(result.name).toBe("Amina Ochieng")
  })

  it("falls back to name when firstName/lastName absent", () => {
    const result = extractUserDetails({ id: "u2", name: "Juma" })
    expect(result.name).toBe("Juma")
  })

  it("defaults to 'Unknown User' when no name fields", () => {
    const result = extractUserDetails({ id: "u3" })
    expect(result.name).toBe("Unknown User")
  })

  it("defaults id to 'unknown' when missing", () => {
    const result = extractUserDetails({})
    expect(result.id).toBe("unknown")
  })

  it("defaults email to empty string", () => {
    const result = extractUserDetails({ id: "u4" })
    expect(result.email).toBe("")
  })
})

describe("SYSTEM_USER_ID", () => {
  it("equals 'system'", () => {
    expect(SYSTEM_USER_ID).toBe("system")
  })
})
