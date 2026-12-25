/** The account-setup group mail: what is posted, and what the confirmation says. */

export type EmailGroup = "all" | "first" | "second"

export function onboardingBody(cohort: string, group: EmailGroup) {
  return { cohort, type: "onboarding" as const, group }
}

/** Halves follow the server's split: the first takes the extra person. */
export function onboardingCount(group: EmailGroup, total: number): number {
  const first = Math.ceil(total / 2)
  return group === "all" ? total : group === "first" ? first : total - first
}

export function onboardingConfirmation(cohort: string, eventName: string | null, group: EmailGroup, total: number): string {
  const which = group === "all" ? "everyone" : group === "first" ? "the first half" : "the second half"
  const event = eventName ? `${eventName} (${cohort})` : cohort
  return `Email account-setup instructions for ${event} to ${which}: ${onboardingCount(group, total)} of ${total} people. A sent email cannot be recalled.`
}
