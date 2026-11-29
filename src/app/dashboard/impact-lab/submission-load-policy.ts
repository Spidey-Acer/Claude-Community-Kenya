/**
 * Pure rules for how a submission reload may touch the form.
 *
 * A reload (deadline passed, save rejected, window moved) must never replace
 * text a team typed since its last save: that text is the only copy.
 * Kept free of React so the rule is unit-testable.
 */

export type SubmissionStatus = "no_team" | "open" | "closed";

/** Copy shown above the read-only form when unsaved text was caught by the close. */
export const UNSAVED_AT_CLOSE_NOTICE =
  "Submissions are closed. What you typed after your last save was not submitted. Copy it now and show it to an organizer.";

/** Whether a load may replace the form fields with the server's version. */
export function shouldApplyServerForm(isDirty: boolean): boolean {
  return !isDirty;
}

/** Whether to show the "typed text was not submitted" line. */
export function showUnsavedAtCloseNotice(
  isDirty: boolean,
  status: SubmissionStatus | null
): boolean {
  return isDirty && status === "closed";
}
