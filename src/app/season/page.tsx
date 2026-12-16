import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { SITE_CONFIG } from "@/lib/constants"
import { seasonIndexTarget } from "@/lib/seasons/queries"

/**
 * `/season` has no content of its own: it sends the visitor to the live
 * season, or to the most recent one when none is running (never a 500).
 * Dynamic so "today" is read per request, not frozen at build time.
 */
export const dynamic = "force-dynamic"

export function generateMetadata(): Metadata {
  return { alternates: { canonical: `${SITE_CONFIG.url}${seasonIndexTarget()}` } }
}

export default function SeasonIndexPage(): never {
  redirect(seasonIndexTarget())
}
