import Link from "next/link";
import { FileText } from "lucide-react";
import type { ConversationsReportView } from "@/lib/conversations/queries";

/**
 * Compact card surfacing the written report from a Claude Conversations
 * event linked to this Impact Lab cohort (ImpactLabEvent.conversationsEventId).
 * Server component — no state, just links out to the report and the public
 * conversation page. Terminal Noir classes, matching the rest of this page.
 */
export function ConversationsReportCard({
  report,
}: {
  report: ConversationsReportView;
}) {
  const firstParagraph = report.reportSummary.split(/\n\s*\n/)[0] ?? "";

  return (
    <section
      className="mb-6 rounded-card border border-sand bg-paper-card p-5"
      aria-label="Claude Conversations report"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl border border-sand-2 bg-paper-card">
          <FileText className="h-4 w-4 text-ink-soft" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-inter text-small font-semibold text-ink">
            From Claude Conversations: {report.event.title}
          </h2>
          {firstParagraph && (
            <p className="mt-2 text-small leading-relaxed text-ink-soft">
              {firstParagraph}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {report.reportUrl && (
              <a
                href={report.reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-3 py-1.5 text-small font-inter font-semibold text-on-band transition-colors hover:bg-band-bg-hover"
              >
                Read the report
              </a>
            )}
            <Link
              href={`/conversations/${report.event.slug}`}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-3 py-1.5 text-small font-inter text-ink-soft transition-colors hover:border-clay hover:text-clay"
            >
              See the conversation
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
