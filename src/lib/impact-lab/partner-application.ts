/**
 * Impact Lab partner applications: an organisation brings a problem the
 * community feels, and CCK organisers review it in /admin/partners.
 *
 * One module owns the contract so the public form, the public route, the
 * admin routes, the purge cron and the tests cannot drift apart. It imports
 * nothing from Prisma, so it is safe to import from a client component; the
 * status list mirrors the PartnerApplicationStatus enum in prisma/schema.prisma
 * and a test pins the two together.
 *
 * Decisions (plan 2026-12-14, approved by Peter):
 * - D1: companies and social enterprises may apply, if the problem is one the
 *   community feels, not a product.
 * - D2: a declined application is deleted 90 days after the decline, anything
 *   else 12 months after its status last changed.
 * - D4: the consent wording below, version 2026-12-v1.
 */

import { z } from "zod"
import {
  zodSanitizeEmail,
  zodSanitizeMultilineText,
  zodSanitizePhoneNumber,
  zodSanitizeString,
} from "@/lib/input-sanitization"

export const PARTNER_SECTORS = [
  "NGO_COMMUNITY",
  "HEALTH_FACILITY",
  "GOVERNMENT",
  "EDUCATION",
  "COMPANY_SOCIAL_ENTERPRISE",
  "OTHER",
] as const
export type PartnerSector = (typeof PARTNER_SECTORS)[number]

export const PARTNER_SECTOR_LABELS: Record<PartnerSector, string> = {
  NGO_COMMUNITY: "NGO or community group",
  HEALTH_FACILITY: "Hospital or health facility",
  GOVERNMENT: "County or government office",
  EDUCATION: "School, college or university",
  COMPANY_SOCIAL_ENTERPRISE: "Company or social enterprise",
  OTHER: "Other",
}

/** Shown under the company option (D1). */
export const PARTNER_COMPANY_HINT =
  "Only for a problem the community feels, not a product you want built or sold."

export const PARTNER_AVAILABILITY = ["NEXT_MONTH", "ONE_TO_THREE_MONTHS", "LATER", "NOT_SURE"] as const
export type PartnerAvailability = (typeof PARTNER_AVAILABILITY)[number]

export const PARTNER_AVAILABILITY_LABELS: Record<PartnerAvailability, string> = {
  NEXT_MONTH: "Next month",
  ONE_TO_THREE_MONTHS: "In 1 to 3 months",
  LATER: "Later",
  NOT_SURE: "Not sure yet",
}

export const PARTNER_STATUSES = ["NEW", "CONTACTED", "ACCEPTED", "DECLINED"] as const
export type PartnerStatus = (typeof PARTNER_STATUSES)[number]

export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
}

/** Field length limits, shared by the form's maxLength and the schema. */
export const PARTNER_LIMITS = {
  orgName: { min: 2, max: 120 },
  contactName: { min: 2, max: 100 },
  role: { min: 2, max: 100 },
  email: { max: 254 },
  phone: { max: 20 },
  problem: { min: 80, max: 3000 },
  dataAvailable: { min: 10, max: 1500 },
  adminNotes: { max: 3000 },
} as const

/** Largest request body the public route reads. */
export const PARTNER_BODY_MAX_BYTES = 16 * 1024

/** A second submission from the same email inside this window makes no new row. */
export const PARTNER_REPEAT_WINDOW_HOURS = 24

export const PARTNER_CONSENT_VERSION = "2026-12-v1"

export const PARTNER_CONSENT_TEXT =
  "I agree that Claude Community Kenya may keep these details to contact me about this problem and a possible Impact Lab. Only CCK organisers can see them, and nothing is published. If we put the problem forward for a Lab, we share our organisation's name and the problem with Anthropic, which approves Labs; we ask before sharing my contact details. CCK deletes this 90 days after declining it, and within 12 months in any case. I can ask for deletion sooner."

/** The one success message: the same for a new row, a repeat and a caught bot. */
export const PARTNER_RECEIVED_MESSAGE =
  "Thank you. We have your problem. A CCK organiser reads every submission and will email you if it could suit an Impact Lab."

/**
 * Honeypot. Real visitors never see or fill this input (it is hidden and out
 * of the tab order); a non-empty value marks a bot. The route checks it before
 * validation and answers with the normal success without writing.
 */
export const PARTNER_HONEYPOT_FIELD = "website" as const

/** True when the honeypot field holds anything but whitespace. */
export function isHoneypotTripped(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false
  const value = (body as Record<string, unknown>)[PARTNER_HONEYPOT_FIELD]
  return typeof value === "string" && value.trim() !== ""
}

/**
 * Required free text. The sanitiser strips tags after the length check, so a
 * value made only of markup would pass `min` and store as "": the refine
 * after the transform catches that.
 */
function requiredText(min: number, max: number, message: string, sanitize: (value: string) => string) {
  return z
    .string({ error: message })
    .trim()
    .min(min, message)
    .max(max, message)
    .transform(sanitize)
    .refine((value) => value.length >= min, { message })
}

const PHONE_PATTERN = /^[+\d][\d\s()-]{6,19}$/

export const partnerApplicationSchema = z
  .object({
    orgName: requiredText(2, PARTNER_LIMITS.orgName.max, "Enter your organisation's name (2 to 120 characters).", zodSanitizeString),
    sector: z.enum(PARTNER_SECTORS, { error: "Choose the kind of organisation." }),
    contactName: requiredText(2, PARTNER_LIMITS.contactName.max, "Enter a contact name (2 to 100 characters).", zodSanitizeString),
    role: requiredText(2, PARTNER_LIMITS.role.max, "Enter your role (2 to 100 characters).", zodSanitizeString),
    email: z
      .string({ error: "Enter a work email like you@organisation.org." })
      .trim()
      .max(PARTNER_LIMITS.email.max, "Enter a work email like you@organisation.org.")
      .email("Enter a work email like you@organisation.org.")
      .transform(zodSanitizeEmail),
    phone: z
      .string({ error: "Enter a phone number, or leave it blank." })
      .trim()
      .max(PARTNER_LIMITS.phone.max, "Enter a phone number, or leave it blank.")
      .refine((value) => value === "" || PHONE_PATTERN.test(value), {
        message: "Enter a phone number, or leave it blank.",
      })
      .transform((value) => (value ? zodSanitizePhoneNumber(value) : undefined))
      .optional(),
    problem: requiredText(
      PARTNER_LIMITS.problem.min,
      PARTNER_LIMITS.problem.max,
      "Describe the problem in 80 to 3000 characters.",
      zodSanitizeMultilineText(PARTNER_LIMITS.problem.max),
    ),
    dataAvailable: requiredText(
      PARTNER_LIMITS.dataAvailable.min,
      PARTNER_LIMITS.dataAvailable.max,
      'Tell us what data you could share in 10 to 1500 characters. "None yet" is fine.',
      zodSanitizeMultilineText(PARTNER_LIMITS.dataAvailable.max),
    ),
    availability: z.enum(PARTNER_AVAILABILITY, { error: "Choose when you could join a few working calls." }),
    consent: z.literal(true, { error: "Tick the box to agree, or we cannot keep your details." }),
    // Read only by isHoneypotTripped; never stored.
    [PARTNER_HONEYPOT_FIELD]: z.string().max(500).optional(),
  })
  .strict()

export type PartnerApplicationInput = z.infer<typeof partnerApplicationSchema>

/** First message per top-level field: the shape the public form renders. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path[0]
    if (key !== undefined && !details[String(key)]) details[String(key)] = issue.message
  }
  return details
}

/** Admin review: move an application between statuses and keep private notes. */
export const partnerReviewSchema = z
  .object({
    status: z.enum(PARTNER_STATUSES).optional(),
    adminNotes: z
      .string()
      .max(PARTNER_LIMITS.adminNotes.max)
      .transform(zodSanitizeMultilineText(PARTNER_LIMITS.adminNotes.max))
      .optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.adminNotes !== undefined, {
    message: "Nothing to update.",
  })

export type PartnerReviewInput = z.infer<typeof partnerReviewSchema>

/**
 * What the partner routes log about an error: its name and Prisma code only.
 * Never the message, because a Prisma error message can quote the values it
 * was given, and the logs must never hold what people submitted.
 */
export function partnerErrorTag(error: unknown): string {
  if (!(error instanceof Error)) return "unknown"
  const code = (error as { code?: unknown }).code
  return typeof code === "string" ? `${error.name} ${code}` : error.name
}

/** D2: days a declined application is kept after the decline. */
export const PARTNER_DECLINED_RETENTION_DAYS = 90
/** D2: days any application is kept after its status last changed. */
export const PARTNER_RETENTION_DAYS = 365

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * The purge cron's where clause: declined and untouched for 90 days, or
 * untouched for 12 months whatever the status.
 * @param now - the moment the purge runs
 */
export function partnerPurgeWhere(now: Date) {
  const daysBefore = (days: number) => new Date(now.getTime() - days * MS_PER_DAY)
  return {
    OR: [
      { status: "DECLINED" as const, statusChangedAt: { lt: daysBefore(PARTNER_DECLINED_RETENTION_DAYS) } },
      { statusChangedAt: { lt: daysBefore(PARTNER_RETENTION_DAYS) } },
    ],
  }
}
