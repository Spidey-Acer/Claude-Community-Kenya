/**
 * ResultBanner — "Nairobi picked this" banner on a Conversations event page,
 * rendered above everything else once ConversationsPage.result is
 * published. A permanently-dark panel regardless of light/dark theme, so it
 * uses the non-inverting --panel-dark trio (never bg-ink — see repo Known
 * Issues). Server component.
 */

import { Button, PANEL_DARK } from "@/components/karibu/kit";
import type { ConversationsResult } from "@/lib/conversations/queries";

interface ResultBannerProps {
  result: ConversationsResult;
  /** CTA target — see ConversationsPageView.impactLabLumaUrl for how this is chosen. */
  ctaUrl: string | null;
}

export function ResultBanner({ result, ctaUrl }: ResultBannerProps) {
  return (
    <section aria-label="The room's decision" className={`${PANEL_DARK} space-y-4 p-5`}>
      <p className="font-inter text-small font-semibold text-on-panel-dark-muted">Nairobi picked this</p>
      <h2 className="break-words font-display text-title font-medium tracking-tight text-on-panel-dark sm:text-title-sm">
        {result.winner.title}
      </h2>
      <p className="font-inter text-body text-on-panel-dark-muted">{result.winner.statement}</p>

      {result.runnersUp.length > 0 && (
        <div>
          <p className="mb-2 font-inter text-small font-semibold text-on-panel-dark-muted">Runners-up</p>
          <ul className="space-y-1.5" role="list">
            {result.runnersUp.map((r, i) => (
              <li key={i} className="font-inter text-body text-on-panel-dark">
                {r.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.note && <p className="font-inter text-small italic text-on-panel-dark-muted">{result.note}</p>}

      {ctaUrl && (
        <Button variant="onDark" href={ctaUrl} external className="w-full sm:w-auto">
          See it built at Claude Impact Lab
        </Button>
      )}
    </section>
  );
}
