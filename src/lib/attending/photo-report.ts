/**
 * What the card page tells the site when a photo did not arrive, shared by the
 * page and the route that logs it. The facts are about the phone and its
 * browser. There is no room in the shape for a photo, a file name or a person.
 */
import { z } from "zod"

export const PHOTO_WAYS = ["picker", "any-app", "plain-field", "camera"] as const
export const PHOTO_OUTCOMES = ["cancelled", "unreadable", "page-closed", "camera-failed", "added-after-failure"] as const

const short = (max: number) => z.string().max(max).regex(/^[\w .:/+;()-]*$/)

export const photoReportSchema = z.strictObject({
  way: z.enum(PHOTO_WAYS),
  outcome: z.enum(PHOTO_OUTCOMES),
  files: z.number().int().min(0).max(100),
  fileType: short(60),
  fileKb: z.number().int().min(0).max(1_000_000),
  secondsOpen: z.number().int().min(0).max(86_400),
  /** The phone covered the page while the picker was open. */
  pageWasHidden: z.boolean(),
  /** The camera's own error name, such as NotAllowedError. */
  errorName: short(40),
  browser: short(80),
  system: short(40),
  model: short(40),
  insideAnotherApp: z.boolean(),
  memoryGb: z.number().min(0).max(1024),
})
export type PhotoReport = z.infer<typeof photoReportSchema>
export type PhotoWay = PhotoReport["way"]
