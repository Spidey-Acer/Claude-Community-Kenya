import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  PARTNER_ORG_TYPES,
  PARTNER_STATUSES,
  isHoneypotTripped,
  partnerApplicationSchema,
  partnerReviewSchema,
} from "../partner-application"

const VALID_APPLICATION = {
  orgName: "Kibera Community Health Network",
  orgType: "NONPROFIT",
  contactName: "Programme Lead",
  email: "Programmes@Example.org",
  phone: "+254 700 000 000",
  problemTitle: "Volunteer visits never get added up",
  problem:
    "Our community health volunteers record household visits in paper notebooks. Supervisors only see totals once a month, too late to spot a missed household.",
  affected: "About 120 volunteers and the 6,000 households they visit.",
  dataAvailable: "Paper notebooks and a monthly summary spreadsheet.",
  preferredCity: "Nairobi",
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

describe("partner application enums", () => {
  it("match the Prisma enums they mirror", () => {
    expect([...PARTNER_ORG_TYPES]).toEqual(prismaEnum("PartnerOrgType"))
    expect([...PARTNER_STATUSES]).toEqual(prismaEnum("PartnerApplicationStatus"))
  })
})

describe("partnerApplicationSchema", () => {
  it("accepts a complete application and normalises the email", () => {
    const result = partnerApplicationSchema.safeParse(VALID_APPLICATION)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe("programmes@example.org")
      expect(result.data.phone).toBe("+254700000000")
    }
  })

  it("treats an empty phone as not given", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, phone: "" })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.phone).toBeUndefined()
  })

  it("rejects an organisation type outside the eligible list", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, orgType: "COMPANY" })
    expect(result.success).toBe(false)
  })

  it("rejects a city outside the list", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, preferredCity: "Kampala" })
    expect(result.success).toBe(false)
  })

  it("rejects a problem statement that is too short", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, problem: "Too short." })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0].path).toEqual(["problem"])
  })

  it("rejects a value that is only markup once sanitised", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, orgName: "<b></b><i></i>" })
    expect(result.success).toBe(false)
  })

  it("strips tags from free text", () => {
    const result = partnerApplicationSchema.safeParse({
      ...VALID_APPLICATION,
      problemTitle: "Queue <script>alert(1)</script>visibility",
    })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.problemTitle).toBe("Queue visibility")
  })

  it("rejects a malformed phone number", () => {
    const result = partnerApplicationSchema.safeParse({ ...VALID_APPLICATION, phone: "call me" })
    expect(result.success).toBe(false)
  })
})

describe("isHoneypotTripped", () => {
  it("is false when the trap is absent or empty", () => {
    expect(isHoneypotTripped(VALID_APPLICATION)).toBe(false)
    expect(isHoneypotTripped({ ...VALID_APPLICATION, website: "" })).toBe(false)
    expect(isHoneypotTripped({ ...VALID_APPLICATION, website: "   " })).toBe(false)
    expect(isHoneypotTripped(null)).toBe(false)
  })

  it("is true when the trap is filled", () => {
    expect(isHoneypotTripped({ ...VALID_APPLICATION, website: "http://spam.example" })).toBe(true)
  })
})

describe("partnerReviewSchema", () => {
  it("accepts a status change, a notes change, or both", () => {
    expect(partnerReviewSchema.safeParse({ status: "LOCKED" }).success).toBe(true)
    expect(partnerReviewSchema.safeParse({ adminNotes: "Nairobi Lab" }).success).toBe(true)
    expect(partnerReviewSchema.safeParse({ status: "SHORTLISTED", adminNotes: "" }).success).toBe(true)
  })

  it("rejects an empty update and an unknown status", () => {
    expect(partnerReviewSchema.safeParse({}).success).toBe(false)
    expect(partnerReviewSchema.safeParse({ status: "APPROVED" }).success).toBe(false)
  })
})
