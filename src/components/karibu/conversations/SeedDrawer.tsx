/**
 * SeedDrawer — collapsed "if your table is stuck" examples on a
 * Conversations event page. A native <details> so it works with JS
 * disabled; framed explicitly as examples, never a menu to pick from.
 * Server component.
 */

import { ArrowRight } from "lucide-react";
import type { ConversationsSeedProblem } from "@/lib/conversations/queries";

export function SeedDrawer({ seedProblems }: { seedProblems: ConversationsSeedProblem[] }) {
  if (seedProblems.length === 0) return null;

  return (
    <section aria-label="Example problem statements">
      <details className="group rounded-card border border-sand bg-paper-card p-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center font-inter text-body font-semibold text-ink marker:content-none">
          <span className="mr-2 inline-block transition-transform group-open:rotate-90"><ArrowRight aria-hidden="true" className="size-4" /></span>
          If your table is stuck &mdash; what a sharp problem sounds like
        </summary>
        <p className="mb-4 mt-3 font-inter text-body sm:text-small text-ink-muted">
          These are examples to prime the conversation, not a menu to choose
          from. The strongest contribution is the one only your table could
          have written.
        </p>
        <div className="grid gap-3">
          {seedProblems.map((p, i) => (
            <div key={i} className="rounded-ctl border border-sand-2 bg-paper p-4">
              <h4 className="mb-1.5 font-display text-body font-medium text-ink">{p.title}</h4>
              <p className="mb-2 font-inter text-body sm:text-small text-ink-soft">{p.statement}</p>
              {p.buildWedge && (
                <p className="font-inter text-body sm:text-small text-ink-muted">{p.buildWedge}</p>
              )}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
