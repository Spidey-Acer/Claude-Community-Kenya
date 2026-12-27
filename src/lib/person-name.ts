/**
 * The rule for a person's name. Several forms mail "Hi <name>" to whatever
 * address was typed, so a name that carries a web address is an advert sent
 * with our mail.
 */
import { z } from "zod"
import { sanitizeString, zodSanitizeString } from "./input-sanitization"

export const NAME_MESSAGE = "Please enter your name without links."

// Endings a bare domain is likely to have. A list, so "St.John" and "Dr.Achieng" pass.
const ENDINGS = "com|net|org|info|biz|io|co|ke|me|ly|ru|cn|in|uk|us|de|fr|tk|cc|to|gl|gd|ws|be|sh|ai|app|dev|xyz|top|link|click|online|site|shop|live|pro|vip|win|club|icu"
const LINK = new RegExp(
  [
    "https?:|://|www\\.",
    `[\\p{L}\\p{N}-]{2,}\\.(?:${ENDINGS})(?![\\p{L}\\p{N}])`,
    // Anything dotted with a path: t.me/x, 10.0.0.1/a.
    "[\\p{L}\\p{N}-]+\\.[\\p{L}\\p{N}]+/",
  ].join("|"),
  "iu",
)
const CONTROL = /[\p{Cc}\u2028\u2029]/u

const isPlainName = (value: string) =>
  !CONTROL.test(value.trim()) &&
  // Also as it will be stored: tags removed can join "sp<b></b>am.com".
  [value, sanitizeString(value)].every((text) => !LINK.test(text.normalize("NFKC")))

export const personName = (min: number, max: number) =>
  z.string().min(min).max(max).refine(isPlainName, { message: NAME_MESSAGE }).transform(zodSanitizeString)
