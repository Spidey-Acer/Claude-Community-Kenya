import type { Metadata } from "next";
import Link from "next/link";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { PartnerApplicationForm } from "@/components/karibu/partner/PartnerApplicationForm";
import { SITE_CONFIG } from "@/lib/constants";
import { PARTNER_DECLINED_RETENTION_DAYS } from "@/lib/impact-lab/partner-application";

// A static segment, so it wins over /impact-lab/[cohort]: "partner" can never
// be a cohort recap slug.

const TITLE = "Bring a problem to an Impact Lab";
const DESCRIPTION =
  "Does your organisation have a problem the community feels? Tell Claude Community Kenya about it, in your own words, for a possible Impact Lab.";
const URL = `${SITE_CONFIG.url}/impact-lab/partner`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: `${TITLE} | ${SITE_CONFIG.name}`,
    description: DESCRIPTION,
    url: URL,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

/**
 * /impact-lab/partner: organisations bring a problem for a possible Impact
 * Lab. Same layout as /photos/remove. Names no date, venue, city or partner,
 * and promises no Lab: nothing is confirmed until a Lab is approved.
 */
export default function ImpactLabPartnerPage() {
  return (
    <div className="bg-paper pb-16">
      <Masthead
        title="Bring a problem to an Impact Lab."
        lead="At an Impact Lab, builders in the community work with Claude on a real problem that an organisation brings. If yours has one that the people you serve feel every day, tell us about it in your own words."
      />
      <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]`}>
        <PartnerApplicationForm />
        <aside className="space-y-3 font-inter text-small text-ink-soft">
          <h2 className="font-display text-title font-medium text-ink">What happens next</h2>
          <p>A CCK organiser reads every submission.</p>
          <p>If the problem could suit a Lab, we email you to set up a few short working calls about it.</p>
          <p>
            Anthropic approves each Lab. As the Impact Lab handbook puts it: &ldquo;Nothing is confirmed until a Lab is
            approved.&rdquo;
          </p>
          <p>Sending this commits you to nothing.</p>
          <h2 className="pt-3 font-display text-title font-medium text-ink">What we keep</h2>
          <p>
            The details in this form, and when you agreed to us keeping them. Only CCK organisers can see them, and
            nothing is published. We do not keep your IP address.
          </p>
          <p>
            We delete a problem we decline after {PARTNER_DECLINED_RETENTION_DAYS} days, and every submission within 12
            months. Ask us and we will delete it sooner.
          </p>
          <p>
            Questions first? Ask in the{" "}
            <Link href="/join" className="text-clay underline underline-offset-4 hover:text-clay-dark">
              community channels
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
