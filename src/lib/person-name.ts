/**
 * The rule for a person's name: keeps web addresses and line breaks out of our
 * lists. No mail to a typed address carries the name, so this stays small.
 */
import { z } from "zod"
import { zodSanitizeString } from "./input-sanitization"

export const NAME_MESSAGE = "Please enter your name without links."

// A scheme, "www.", a dotted word with a path (bit.ly/x), or a control character.
const REFUSED = /:\/\/|www\.|\.\p{L}+\/|[\p{Cc}\u2028\u2029]/iu

export const isPlainName = (value: string) => !REFUSED.test(value.trim())

export const personName = (min: number, max: number) =>
  z
    .string()
    .min(min)
    // Stop here: a huge value is never searched.
    .max(max, { abort: true })
    .refine(isPlainName, { message: NAME_MESSAGE })
    .transform(zodSanitizeString)
