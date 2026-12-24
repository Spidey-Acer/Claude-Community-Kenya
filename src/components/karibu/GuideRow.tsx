/**
 * GuideRow: one published guide (a community PDF) in the /resources "Guides
 * and notes" list. Title plus a meta line, the whole row a link to the guide
 * page; the PDF download is its own 44px link beside it (links cannot nest).
 * Server component, no client JS.
 */

import Link from "next/link";
import { SiteImage } from "./kit/SiteImage";
import { ChevronRight } from "lucide-react";
import type { GuideView } from "@/lib/data";
import { GUIDE_AUDIENCE_LABELS, guideMetaLine, type GuideAudience } from "@/lib/guides";
import { withDownload } from "@/lib/download-url";

/** Renders one published guide as a row: a link to its page plus a separate PDF download link. */
export function GuideRow({ guide }: { guide: GuideView }) {
  const downloadHref = withDownload(guide.fileUrl, `${guide.slug}.pdf`);
  const audienceLabel = GUIDE_AUDIENCE_LABELS[guide.audience as GuideAudience] ?? guide.audience;
  const meta = guideMetaLine(guide.fileSize, guide.pageCount);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <Link
        href={`/resources/guides/${guide.slug}`}
        className="flex min-h-16 items-center justify-between gap-3 py-3 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
      >
        <span className="relative size-12 shrink-0 overflow-hidden rounded-ctl">
          <SiteImage src={guide.coverUrl} alt={`Cover of ${guide.title}`} fill sizes="48px" className="object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-inter text-subtitle font-semibold text-ink">{guide.title}</span>
          <span className="block font-inter text-body sm:text-small text-ink-soft">
            {audienceLabel}
            {meta ? ` · ${meta}` : ""}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
      </Link>
      <a
        href={downloadHref}
        download
        aria-label={`Download ${guide.title}`}
        className="inline-flex min-h-11 items-center px-1 font-inter text-body font-semibold text-clay hover:text-clay-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
      >
        Download
      </a>
    </li>
  );
}
