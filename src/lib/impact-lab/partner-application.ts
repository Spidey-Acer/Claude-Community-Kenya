/**
 * Impact Lab partner applications: an organisation brings a real problem for
 * an upcoming Impact Lab, and staff shortlist and lock in a few.
 *
 * One module owns the contract so the public form, the public route, the
 * admin routes and the tests cannot drift apart. It imports nothing from
 * Prisma: the enum values below are mirrored in prisma/schema.prisma
 * (PartnerOrgType, PartnerApplicationStatus) and the test pins the two lists
 * together, so this file stays safe to import from a client component.
 *
 * Eligibility comes from the Impact Lab partner rules: a nonprofit or local
 * government body with a real problem statement (hospitals count). Private
 * companies are not offered as a type on purpose: offering "Other" would only
 * collect applications we must decline.
 */

import { z } from "zod"
import {
  zodSanitizeEmail,
  zodSanitizeMultilineText,
  zodSanitizePhoneNumber,
  zodSanitizeString,
} from "@/lib/input-sanitization"

export const PARTNER_ORG_TYPES = ["NONPROFIT", "HOSPITAL", "LOCAL_GOVERNMENT"] as const
export type PartnerOrgType = (typeof PARTNER_ORG_TYPES)[number]

export const PARTNER_ORG_TYPE_LABELS: Record<PartnerOrgType, string> = {
  NONPROFIT: "Nonprofit or community organisation",
  HOSPITAL: "Hospital or health facility",
  LOCAL_GOVERNMENT: "County or local government office",
}

export const PARTNER_CITIES = ["Nairobi", "Mombasa", "Kisumu", "Any"] as const
export type PartnerCity = (typeof PARTNER_CITIES)[number]

export const PARTNER_STATUSES = ["NEW", "SHORTLISTED", "LOCKED", "DECLINED"] as const
export type PartnerStatus = (typeof PARTNER_STATUSES)[number]

export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = {
  NEW: "New",
  SHORTLISTED: "Shortlisted",
  LOCKED: "Locked in",
  DECLINED: "Declined",
}

export const PARTNER_LIMITS = {
  orgName: 150,
  contactName: 100,
  phone: 20,
  problemTitle: 150,
  problem: 3000,
  affected: 1500,
  dataAvailable: 1500,
  adminNotes: 3000,
} as const

/**
 * Honeypot. Real visitors never see or fill this input (it is visually hidden
 * and out of the tab order on the form); a non-empty value marks a bot. The
 * route checks it before validation and answers with the normal success shape
 * without writing, so a bot cannot tell it was caught.
 */
export const PARTNER_HONEYPOT_FIELD = "website" as const

export function isHoneypotTripped(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false
  const value = (body as Record<string, unknown>)[PARTNER_HONEYPOT_FIELD]
  return typeof value === "string" && value.trim() !== ""
}

/** Optional text input: an empty string from the form means "not given". */
const optionalTrimmed = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((value) => (value && value.trim() ? value : undefined))

/**
 * Required free text. The sanitizer strips tags after the length check, so a
 * value made only of markup ("<b></b>") would pass `min` and then store as an
 * empty string: the trailing refine catches that.
 */
const requiredText = (
  min: number,
  max: number,
  message: string,
  sanitize: (value: string) => string,
) =>
  z
    .string()
    .trim()
    .min(min, message)
    .max(max)
    .transform(sanitize)
    .refine((value) => value.length >= min, { message })

export const partnerApplicationSchema = z.object({
  orgName: requiredText(2, PARTNER_LIMITS.orgName, "Please enter your organisation's name.", zodSanitizeString),
  orgType: z.enum(PARTNER_ORG_TYPES, { error: "Please choose the type of organisation." }),
  contactName: requiredText(2, PARTNER_LIMITS.contactName, "Please enter a contact name.", zodSanitizeString),
  email: z.string().trim().email("Please enter a valid work email.").max(254).transform(zodSanitizeEmail),
  phone: optionalTrimmed(PARTNER_LIMITS.phone)
    .refine((value) => value === undefined || /^[+\d][\d\s()-]{6,19}$/.test(value), {
      message: "Please enter a valid phone number, or leave it blank.",
    })
    .transform((value) => (value ? zodSanitizePhoneNumber(value) : undefined)),
  problemTitle: requiredText(
    5,
    PARTNER_LIMITS.problemTitle,
    "Please give the problem a short title.",
    zodSanitizeString,
  ),
  problem: requiredText(
    80,
    PARTNER_LIMITS.problem,
    "Please describe the problem in at least 80 characters.",
    zodSanitizeMultilineText(PARTNER_LIMITS.problem),
  ),
  affected: requiredText(
    20,
    PARTNER_LIMITS.affected,
    "Please tell us who is affected, in at least 20 characters.",
    zodSanitizeMultilineText(PARTNER_LIMITS.affected),
  ),
  dataAvailable: requiredText(
    10,
    PARTNER_LIMITS.dataAvailable,
    'Please tell us what data or records exist, even if it is "none yet".',
    zodSanitizeMultilineText(PARTNER_LIMITS.dataAvailable),
  ),
  preferredCity: z.enum(PARTNER_CITIES, { error: "Please choose a city." }),
  // Read only by isHoneypotTripped; never stored or rendered.
  website: z.string().optional(),
})

export type PartnerApplicationInput = z.infer<typeof partnerApplicationSchema>

/** First message per top-level field, the shape the public form renders. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path[0]
    if (key !== undefined && !details[String(key)]) details[String(key)] = issue.message
  }
  return details
}

/** Admin review: move an application between states and keep private notes. */
export const partnerReviewSchema = z
  .object({
    status: z.enum(PARTNER_STATUSES).optional(),
    adminNotes: z
      .string()
      .max(PARTNER_LIMITS.adminNotes)
      .transform(zodSanitizeMultilineText(PARTNER_LIMITS.adminNotes))
      .optional(),
  })
  .refine((value) => value.status !== undefined || value.adminNotes !== undefined, {
    message: "Nothing to update.",
  })

export type PartnerReviewInput = z.infer<typeof partnerReviewSchema>
