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
