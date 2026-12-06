import type { Metadata } from "next";
import { auth } from "@/auth";
import { getAudienceCookie } from "@/lib/karibu/cookies";
import { AUDIENCE_LABELS, isAudience } from "@/lib/karibu/types";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { AuthShell } from "@/components/karibu/AuthShell";
import { META, SUBHEAD } from "@/components/karibu/kit";
import { ResetKaribuButton } from "./ResetKaribuButton";

export const metadata: Metadata = {
  title: "Your data | Claude Community Kenya",
  description: "Manage the data saved for your visit.",
  alternates: { canonical: "/account/data" },
  robots: { index: false, follow: false },
};

/** Converts a raw cookie value to a human-readable string. */
function humanizeAudience(raw: string | null): string {
  if (!raw) return "No personalization saved.";
  if (raw === "skipped") return "Skipped — no audience selected.";
  if (isAudience(raw)) return AUDIENCE_LABELS[raw];
  return "Unknown audience value.";
}

export default async function AccountDataPage() {
  const [session, audienceCookie] = await Promise.all([
    auth(),
    getAudienceCookie(),
  ]);

  const email = session?.user?.email ?? null;
  const audienceLabel = humanizeAudience(audienceCookie);
  const hasPersonalization = audienceCookie !== null;

  return (
    <AuthShell heading="Your data" lead="Data saved during your visit to claudekenya.org.">
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Your data" },
        ]}
      />

      <div className="space-y-4">
        {email && (
          <section aria-label="Signed-in account" className="rounded-card border border-sand bg-paper-card p-5">
            <p className={META}>Signed in as</p>
            <p className={`${SUBHEAD} break-words`}>{email}</p>
          </section>
        )}

        <section aria-label="Onboarding personalization" className="rounded-card border border-sand bg-paper-card p-5">
          <p className={META}>Your audience</p>
          <p className={SUBHEAD}>{audienceLabel}</p>

          {hasPersonalization && (
            <div className="mt-4 space-y-4">
              <p className="font-inter text-small text-ink-soft">
                Resetting clears the <code>cck-audience</code> cookie and removes the linked session from the
                database. The welcome wizard will run again on your next visit.
              </p>
              <ResetKaribuButton />
            </div>
          )}
        </section>
      </div>
    </AuthShell>
  );
}
