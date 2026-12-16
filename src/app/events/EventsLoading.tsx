import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";
import { WRAP } from "@/components/karibu/kit";

/**
 * Listing skeleton for /events: the same shape as KaribuEvents (an h1 bar, one
 * row of filter chips, a "Coming up" block, four 64px row placeholders).
 * `min-h-svh` keeps the page at least one screen tall, so the footer starts
 * below the fold and does not jump when the real list replaces the skeleton
 * (measured on production: that jump was the 0.9 layout shift).
 */
export default function EventsLoading() {
  return (
    <SkeletonPage label="Loading events" className="min-h-svh">
      <div className={`${WRAP} pb-4 pt-6`}>
        <Skeleton className="mb-3 h-9 w-40" />
        <Skeleton className="h-5 w-full max-w-md" delay={0.08} />
      </div>

      <div className="border-b border-sand">
        <div className={`${WRAP} flex gap-2 overflow-hidden py-2.5`}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-24 shrink-0 rounded-full" delay={0.12 + index * 0.04} />
          ))}
        </div>
      </div>

      <div className={`${WRAP} pt-6`}>
        <Skeleton className="mb-4 h-7 w-36" delay={0.28} />
        <Skeleton className="h-[84px] w-full rounded-card" delay={0.32} />
      </div>

      <div className={`${WRAP} pt-6`}>
        <Skeleton className="mb-4 h-7 w-40" delay={0.36} />
        <div className="divide-y divide-sand border-y border-sand">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex h-16 items-center py-3.5">
              <Skeleton className="h-full w-full rounded-ctl" delay={0.4 + index * 0.04} />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
