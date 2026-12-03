/**
 * EventActionBar: the register button kept in reach on a phone while
 * registration is open. Fixed just above the bottom tabs, hidden from `lg` up
 * where the rail's own button is visible. A plain component with no hooks.
 *
 * `data-action-bar` is the hook the footer uses to add bottom padding while
 * this bar is on the page (see KaribuFooter), so the bar never covers the
 * footer's last lines. The bar is 76px tall: a 52px button plus 12px padding
 * above and below; keep the footer's `76px` in step with that.
 */

import { Button } from "@/components/karibu/kit";

interface EventActionBarProps {
  /** Short date shown beside the button, for example "Sat 12 Dec". */
  dateLabel: string;
  registerUrl: string;
}

export function EventActionBar({ dateLabel, registerUrl }: EventActionBarProps) {
  return (
    <div
      data-action-bar=""
      className="fixed inset-x-0 bottom-[calc(var(--spacing-tabs)+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-sand bg-paper px-5 py-3 lg:hidden"
    >
      <p className="min-w-0 shrink-0 font-inter text-small font-semibold text-ink">{dateLabel}</p>
      <Button href={registerUrl} external className="min-w-0 flex-1">
        Register for free
      </Button>
    </div>
  );
}
