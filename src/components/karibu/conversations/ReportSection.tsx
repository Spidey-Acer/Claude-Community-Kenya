/**
 * ReportSection — "The report" section on a public Conversations event page,
 * shown when the admin has attached a written brief (reportSummary) and/or a
 * link to the full report (reportUrl). Renders after the contribution
 * columns/form. Server component, kit tokens.
 */

import { Button, SectionHeading } from "@/components/karibu/kit";

interface ReportSectionProps {
  reportSummary: string | null;
  reportUrl: string | null;
}

export function ReportSection({ reportSummary, reportUrl }: ReportSectionProps) {
  if (!reportSummary && !reportUrl) return null;

  const paragraphs = reportSummary ? reportSummary.split(/\n\s*\n/) : [];

  return (
    <section aria-labelledby="conversations-report-heading">
      <SectionHeading id="conversations-report-heading" title="The report" />
      <div className="space-y-4 rounded-card border border-sand bg-paper-card p-5">
        {paragraphs.map((p, i) => (
          <p key={i} className="font-inter text-body text-ink">
            {p}
          </p>
        ))}
        {reportUrl && (
          <Button href={reportUrl} external className="w-full sm:w-auto">
            Read the report
          </Button>
        )}
      </div>
    </section>
  );
}
