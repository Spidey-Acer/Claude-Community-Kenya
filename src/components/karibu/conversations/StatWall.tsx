/**
 * StatWall — the framing-stats grid on a Conversations event page. Each card
 * pairs one line with its source, person-first rather than ministry-first
 * (the line reads like a fact about people, the source is the small print
 * underneath, never the headline). Server component.
 */

import { Reveal } from "@/components/karibu/motion/Reveal";
import type { ConversationsFramingStat } from "@/lib/conversations/queries";

export function StatWall({ stats }: { stats: ConversationsFramingStat[] }) {
  if (stats.length === 0) return null;

  return (
    <section aria-label="Why this matters">
      <Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          {stats.map((stat, i) => (
            <div key={i} className="rounded-card border border-sand bg-paper-card p-5">
              <p className="mb-3 font-display text-subtitle font-medium text-ink">{stat.line}</p>
              {stat.source && (
                <p className="font-inter text-caption text-ink-muted">
                  {stat.source}
                </p>
              )}
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
