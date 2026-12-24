import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  PARTNER_AVAILABILITY,
  PARTNER_CONSENT_TEXT,
  PARTNER_CONSENT_VERSION,
  PARTNER_DECLINED_RETENTION_DAYS,
  PARTNER_RETENTION_DAYS,
  PARTNER_SECTORS,
  PARTNER_SECTOR_LABELS,
  PARTNER_STATUSES,
  isHoneypotTripped,
  partnerApplicationSchema,
  partnerPurgeWhere,
  partnerReviewSchema,
} from "../partner-application"

const VALID = {
  orgName: "Kibera Community Health Network",
  sector: "NGO_COMMUNITY",
  contactName: "Programme Lead",
  role: "Programme coordinator",
  email: "Programmes@Example.org",
  phone: "+254 700 000 000",
  problem:
    "Our community health volunteers record household visits in paper notebooks. Supervisors only see totals once a month, too late to spot a missed household.",
  dataAvailable: "Paper notebooks and a monthly summary spreadsheet.",
  availability: "ONE_TO_THREE_MONTHS",
  consent: true,
}

/** Reads an enum's values out of prisma/schema.prisma. */
function prismaEnum(name: string): string[] {
  const schema = readFileSync(fileURLToPath(new URL("../../../../prisma/schema.prisma", import.meta.url)), "utf8")
  const match = schema.match(new RegExp(`enum ${name} \\{([^}]*)\\}`))
  if (!match) throw new Error(`enum ${name} not found in schema.prisma`)
  return match[1]
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, "").trim())
    .filter(Boolean)
}

function parse(overrides: Record<string, unknown>) {
  return partnerApplicationSchema.safeParse({ ...VALID, ...overrides })
}

describe("partner application lists", () => {
  it("statuses match the Prisma enum", () => {
    expect([...PARTNER_STATUSES]).toEqual(prismaEnum("PartnerApplicationStatus"))
    expect([...PARTNER_STATUSES]).toEqual(["NEW", "CONTACTED", "ACCEPTED", "DECLINED"])
  })

  it("offers the six sectors, companies and social enterprises included (D1)", () => {
    expect(PARTNER_SECTORS).toHaveLength(6)
    expect(PARTNER_SECTOR_LABELS.COMPANY_SOCIAL_ENTERPRISE).toBe("Company or social enterprise")
  })

  it("offers four availability answers", () => {
    expect([...PARTNER_AVAILABILITY]).toEqual(["NEXT_MONTH", "ONE_TO_THREE_MONTHS", "LATER", "NOT_SURE"])
  })

  it("carries the approved consent wording, version 2026-12-v1 (D4)", () => {
    expect(PARTNER_CONSENT_VERSION).toBe("2026-12-v1")
    expect(PARTNER_CONSENT_TEXT).toContain("we share our organisation's name and the problem with Anthropic")
    expect(PARTNER_CONSENT_TEXT).toContain("CCK deletes this 90 days after declining it, and within 12 months in any case.")
  })
})

describe("partnerApplicationSchema", () => {
  it("accepts a complete application and normalises email and phone", () => {
    const result = partnerApplicationSchema.safeParse(VALID)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe("programmes@example.org")
      expect(result.data.phone).toBe("+254700000000")
    }
  })

  it("treats an empty or missing phone as not given", () => {
    const empty = parse({ phone: "" })
    expect(empty.success && empty.data.phone).toBeUndefined()
    const { phone: _phone, ...withoutPhone } = VALID
    void _phone
    const missing = partnerApplicationSchema.safeParse(withoutPhone)
    expect(missing.success && missing.data.phone).toBeUndefined()
  })

  it.each([
    ["orgName", "A", 2],
    ["orgName", "x".repeat(121), 120],
    ["contactName", "B", 2],
    ["contactName", "x".repeat(101), 100],
    ["role", "C", 2],
    ["role", "x".repeat(101), 100],
    ["problem", "x".repeat(79), 80],
    ["problem", "x".repeat(3001), 3000],
    ["dataAvailable", "x".repeat(9), 10],
    ["dataAvailable", "x".repeat(1501), 1500],
  ])("rejects %s of length %#", (field, value) => {
    const result = parse({ [field]: value })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0].path).toEqual([field])
  })

  it.each([
    ["orgName", 2],
    ["orgName", 120],
    ["role", 100],
    ["problem", 80],
    ["problem", 3000],
    ["dataAvailable", 10],
    ["dataAvailable", 1500],
  ])("accepts %s at the limit %i", (field, length) => {
    expect(parse({ [field]: "x".repeat(length as number) }).success).toBe(true)
  })

  it('accepts "none yet" as the data answer', () => {
    expect(parse({ dataAvailable: "None yet, sorry" }).success).toBe(true)
  })

  it("rejects an email over 254 characters and a malformed one", () => {
    expect(parse({ email: `${"a".repeat(250)}@example.org` }).success).toBe(false)
    expect(parse({ email: "not-an-email" }).success).toBe(false)
  })

  it("rejects a malformed or over-long phone", () => {
    expect(parse({ phone: "call me" }).success).toBe(false)
    expect(parse({ phone: "+254 700 000 000 000 000" }).success).toBe(false)
  })

  it("rejects a sector or availability outside the list", () => {
    expect(parse({ sector: "BANK" }).success).toBe(false)
    expect(parse({ availability: "TOMORROW" }).success).toBe(false)
  })

  it("accepts a company or social enterprise", () => {
    expect(parse({ sector: "COMPANY_SOCIAL_ENTERPRISE" }).success).toBe(true)
  })

  it("requires the consent box to be ticked, as literal true", () => {
    expect(parse({ consent: false }).success).toBe(false)
    expect(parse({ consent: "true" }).success).toBe(false)
    const { consent: _consent, ...withoutConsent } = VALID
    void _consent
    expect(partnerApplicationSchema.safeParse(withoutConsent).success).toBe(false)
  })

  it("refuses unknown keys", () => {
    expect(parse({ userId: "u1" }).success).toBe(false)
    expect(parse({ status: "ACCEPTED" }).success).toBe(false)
  })

  it("strips tags and refuses a value that is only markup", () => {
    const stripped = parse({ orgName: "Coast <script>alert(1)</script>Clinic" })
    expect(stripped.success && stripped.data.orgName).toBe("Coast Clinic")
    expect(parse({ orgName: "<b></b><i></i>" }).success).toBe(false)
  })
})

describe("isHoneypotTripped", () => {
  it("is false when the trap is absent or blank", () => {
    expect(isHoneypotTripped(VALID)).toBe(false)
    expect(isHoneypotTripped({ ...VALID, website: "   " })).toBe(false)
    expect(isHoneypotTripped(null)).toBe(false)
    expect(isHoneypotTripped("text")).toBe(false)
  })

  it("is true when the trap is filled", () => {
    expect(isHoneypotTripped({ ...VALID, website: "http://spam.example" })).toBe(true)
  })
})

describe("partnerReviewSchema", () => {
  it("accepts a status change, a notes change, or both", () => {
    expect(partnerReviewSchema.safeParse({ status: "CONTACTED" }).success).toBe(true)
    expect(partnerReviewSchema.safeParse({ adminNotes: "Call booked" }).success).toBe(true)
    expect(partnerReviewSchema.safeParse({ status: "ACCEPTED", adminNotes: "" }).success).toBe(true)
  })

  it("rejects an empty update, an unknown status and unknown keys", () => {
    expect(partnerReviewSchema.safeParse({}).success).toBe(false)
    expect(partnerReviewSchema.safeParse({ status: "LOCKED" }).success).toBe(false)
    expect(partnerReviewSchema.safeParse({ status: "NEW", email: "x@example.org" }).success).toBe(false)
  })
})

describe("partnerPurgeWhere (D2)", () => {
  const NOW = new Date("2026-12-15T05:00:00Z")
  const DAY = 24 * 60 * 60 * 1000
  const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY)

  interface Row {
    status: string
    statusChangedAt: Date
  }
  type Clause = { status?: string; statusChangedAt: { lt: Date } }

  /** Applies the where clause to a row the way Postgres would. */
  function deletes(row: Row): boolean {
    const where = partnerPurgeWhere(NOW) as { OR: Clause[] }
    expect(Object.keys(where)).toEqual(["OR"])
    return where.OR.some(
      (clause) =>
        (clause.status === undefined || clause.status === row.status) &&
        row.statusChangedAt.getTime() < clause.statusChangedAt.lt.getTime(),
    )
  }

  it("uses 90 and 365 days", () => {
    expect(PARTNER_DECLINED_RETENTION_DAYS).toBe(90)
    expect(PARTNER_RETENTION_DAYS).toBe(365)
  })

  it("deletes a decline 91 days on and keeps one 89 days on", () => {
    expect(deletes({ status: "DECLINED", statusChangedAt: daysAgo(91) })).toBe(true)
    expect(deletes({ status: "DECLINED", statusChangedAt: daysAgo(89) })).toBe(false)
  })

  it.each(["NEW", "CONTACTED", "ACCEPTED"])("keeps %s for 12 months from the last status change", (status) => {
    expect(deletes({ status, statusChangedAt: daysAgo(91) })).toBe(false)
    expect(deletes({ status, statusChangedAt: daysAgo(364) })).toBe(false)
    expect(deletes({ status, statusChangedAt: daysAgo(366) })).toBe(true)
  })
})
