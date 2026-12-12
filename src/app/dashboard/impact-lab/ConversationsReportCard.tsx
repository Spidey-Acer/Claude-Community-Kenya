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
      className="mb-6 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5"
      aria-label="Claude Conversations report"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[var(--dash-line)] bg-[var(--dash-hover)]">
          <FileText className="h-4 w-4 text-ink-soft" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-ink">
            From Claude Conversations: {report.event.title}
          </h2>
          {firstParagraph && (
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              {firstParagraph}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {report.reportUrl && (
              <a
                href={report.reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-clay/40 bg-clay/10 px-3 py-1.5 text-xs font-semibold text-clay transition-colors hover:bg-clay/20"
              >
                Read the report
              </a>
            )}
            <Link
              href={`/conversations/${report.event.slug}`}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-clay/40 hover:text-clay"
            >
              See the conversation
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
