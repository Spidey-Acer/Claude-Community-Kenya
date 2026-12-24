"use client";

/**
 * "Meet the judges" on the public event page.
 *
 * Same content as the participant dashboard's panel, in the Karibu paper
 * theme rather than the dashboard's dark one — the two share the labels and
 * the initials helper, and nothing else worth sharing.
 *
 * Fetched from the client, not server-rendered, because the event page is ISR
 * with a 30-minute window: a judge confirmed an hour before judging would not
 * appear on a statically-rendered page until it happened to revalidate. One
 * fetch on mount, no polling — a venue full of phones sits behind one IP and
 * the read rate limit is per-IP.
 */

import { useEffect, useState } from "react";
import { SiteImage } from "./kit/SiteImage";
import { JUDGE_KIND_LABEL, judgeInitials, type Judge } from "@/lib/impact-lab/roster";
import { H2 } from "./kit/tokens";

interface JudgesResponse {
  success?: boolean;
  judges?: Judge[];
}

/**
 * The published panel for a cohort, fetched once on mount. `null` until the
 * request settles, then the list (possibly empty), so a caller can tell
 * "still loading" from "no judges".
 */
export function useJudges(cohort: string): Judge[] | null {
  const [judges, setJudges] = useState<Judge[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/impact-lab/judges?cohort=${encodeURIComponent(cohort)}`)
      .then((res) => (res.ok ? (res.json() as Promise<JudgesResponse>) : null))
      .then((json) => {
        if (active) setJudges(json?.success && Array.isArray(json.judges) ? json.judges : []);
      })
      // A panel that fails to load leaves the section absent. This is one
      // optional block on a page whose main job is the event itself, and an
      // error box in its place would be worse than nothing.
      .catch(() => {
        if (active) setJudges([]);
      });
    return () => {
      active = false;
    };
  }, [cohort]);

  return judges;
}

export function KaribuJudgesSection({ cohort }: { cohort: string }) {
  const judges = useJudges(cohort) ?? [];
  return <JudgesPanel judges={judges} />;
}

/** The panel itself, given its judges. Renders nothing for an empty list. */
export function JudgesPanel({ judges }: { judges: Judge[] }) {
  if (judges.length === 0) return null;

  return (
    <div className="mt-9">
      <h2 className={`mb-4 ${H2}`}>
        Meet the judges
      </h2>
      <div className="space-y-3">
        {judges.map((judge) => (
          <div key={judge.id} className="rounded-2xl border border-sand bg-paper-card p-5">
            <div className="flex items-start gap-4">
              <Avatar judge={judge} />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-subtitle font-medium text-ink">{judge.name}</span>
                  <span className="font-inter text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {JUDGE_KIND_LABEL[judge.kind]}
                  </span>
                </div>
                <p className="font-inter text-[14px] text-ink-muted">{judge.title}</p>
                {judge.organisation && (
                  <p className="font-inter text-[14px] text-ink-muted">{judge.organisation}</p>
                )}
                {judge.bio && (
                  <p className="mt-2 font-inter text-[14.5px] leading-[1.55] text-ink-soft">
                    {judge.bio}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Avatar({ judge }: { judge: Judge }) {
  return (
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-sand bg-paper-alt">
      <SiteImage
        src={judge.photoUrl}
        alt={judge.name}
        fill
        sizes="48px"
        className="object-cover"
        fallback={<span aria-hidden="true" className="font-inter text-small font-semibold text-clay">{judgeInitials(judge.name)}</span>}
      />
    </span>
  );
}
