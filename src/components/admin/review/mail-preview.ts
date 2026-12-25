export type MailType = "speaker" | "idea" | "join" | "volunteer" | "demo"

const TYPE_LABEL: Record<MailType, string> = {
  speaker: "Speaker Application",
  idea: "Idea Submission",
  join: "Join Application",
  volunteer: "Volunteer Application",
  demo: "Demo Request",
}

/**
 * The words of `sendApplicationReviewEmail`, shown before a decision is sent.
 * mail-preview.test.ts fails if the mail and this copy drift apart.
 */
export function mailPreview(type: MailType, status: "approved" | "rejected", name: string, note: string) {
  const label = TYPE_LABEL[type]
  return {
    subject: `${label} Update — Claude Community Kenya`,
    lines: [
      `Your ${label}: ${status === "approved" ? "Approved" : "Not Moving Forward"}`,
      `Hi ${name},`,
      status === "approved"
        ? `Great news! Your ${label.toLowerCase()} has been approved. We'll be in touch with next steps.`
        : `Thank you for your ${label.toLowerCase()}. After review, we won't be moving forward at this time.`,
      ...(note ? [`Notes from the team: ${note}`] : []),
      "Questions? Reach us at claudecommunitykenya@gmail.com",
    ],
  }
}
