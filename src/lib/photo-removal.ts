/**
 * Photo removal requests: turns the /photos/remove form into the subject and
 * message the existing contact endpoint (/api/contact) stores in the admin
 * inbox. Kept pure so it can be tested without a browser or a database.
 */

/** Pages a photo can appear on, as offered in the form. */
export const PHOTO_PLACES = [
  "The home page",
  "An event page",
  "The about page",
  "A report",
  "Somewhere else on the site",
] as const;

export type PhotoPlace = (typeof PHOTO_PLACES)[number];

/** Longest page link the form accepts. */
export const LINK_MAX = 300;

/**
 * Longest description the form accepts. With the longest place and link and
 * the fixed lines, the message stays under the contact endpoint's 3000 cap.
 */
export const DESCRIPTION_MAX = 2500;

/** The contact endpoint's message cap (/api/contact). */
export const CONTACT_MESSAGE_MAX = 3000;

/** Every removal request carries this subject, so admins can spot them in the inbox. */
export const PHOTO_REMOVAL_SUBJECT = "Photo removal request";

export interface PhotoRemovalInput {
  place: string;
  /** A page link, if the visitor has one. */
  link?: string;
  /** How to find the photo and the person in it. */
  description: string;
}

/**
 * Builds the contact message for a removal request.
 * @returns the subject and message body to POST to /api/contact.
 */
export function photoRemovalMessage({ place, link, description }: PhotoRemovalInput): {
  subject: string;
  message: string;
} {
  const where = (PHOTO_PLACES as readonly string[]).includes(place) ? place : "Not given";
  const lines = [`Where: ${where}`];
  const trimmedLink = link?.trim();
  if (trimmedLink) lines.push(`Link: ${trimmedLink}`);
  lines.push("", "Which photo, and who to look for:", description.trim());
  return { subject: PHOTO_REMOVAL_SUBJECT, message: lines.join("\n") };
}

/** Days a handled removal request stays in the admin inbox before the purge cron deletes it. */
export const PHOTO_REQUEST_RETENTION_DAYS = 90;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Handled requests last updated strictly before this instant are due for deletion. */
export function photoRequestRetentionCutoff(now: Date): Date {
  return new Date(now.getTime() - PHOTO_REQUEST_RETENTION_DAYS * MS_PER_DAY);
}
