/**
 * Email barrel — re-exports every public symbol so `@/lib/email` keeps working.
 */

export { APP_URL, sendEmail, type BatchEmailItem, sendEmailBatch, sendEmailBatchTracked } from "./transport"

export {
  sendSpeakerApplicationNotification,
  sendIdeaSubmissionNotification,
  sendProjectSubmissionNotification,
  sendJoinApplicationNotification,
  sendVolunteerApplicationNotification,
  sendEmailVerificationEmail,
  sendPasswordResetEmail,
  sendApplicationReviewEmail,
} from "./notifications"

export { impactLabAccountEmail, resultsOrdinal, impactLabResultsEmail } from "./impact-lab"
