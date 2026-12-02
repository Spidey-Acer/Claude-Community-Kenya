import type { Metadata } from "next"
import { SITE_CONFIG } from "@/lib/constants"
import { PartnerApplicationForm } from "@/components/karibu/partner/PartnerApplicationForm"

// A static segment, so it wins over /impact-lab/[cohort]: "partner" can never
// be a cohort recap slug.

const TITLE = `Bring a problem to an Impact Lab | ${SITE_CONFIG.name}`
const DESCRIPTION =
  "Nonprofits, health facilities and county offices: bring a real problem for Kenyan builders to work on with Claude at an upcoming Impact Lab."
const URL = `${SITE_CONFIG.url}/impact-lab/partner`

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
}

export default function ImpactLabPartnerPage() {
  return <PartnerApplicationForm />
}
