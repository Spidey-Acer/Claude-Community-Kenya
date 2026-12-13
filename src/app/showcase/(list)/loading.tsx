import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton"
import { WRAP } from "@/components/karibu/kit"

/** Route skeleton for /showcase: mirrors the feed (title, share button, chip row, cards). */
export default function ShowcaseLoading() {
  return (
    <SkeletonPage label="Loading showcase">
      <div className={`${WRAP} flex flex-col items-start gap-3 pb-4 pt-6`}>
        <Skeleton className="h-10 w-full max-w-[420px]" />
        <Skeleton className="h-5 w-full max-w-[560px]" delay={0.08} />
        <Skeleton className="h-ctl w-44 rounded-card" delay={0.16} />
      </div>

      <div className="border-b border-sand">
        <div className={`${WRAP} flex gap-2 overflow-hidden py-2.5`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" delay={0.2 + i * 0.04} />
          ))}
        </div>
      </div>

      <section className={`${WRAP} pb-12 pt-6`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex h-full flex-col overflow-hidden rounded-card border border-sand">
              <Skeleton className="aspect-video w-full rounded-none" delay={0.4 + i * 0.06} />
              <div className="flex flex-1 flex-col p-5">
                <Skeleton className="mb-2 h-6 w-3/4" delay={0.4 + i * 0.06} />
                <Skeleton className="mb-4 h-4 w-full" delay={0.4 + i * 0.06} />
                <Skeleton className="mt-auto h-4 w-1/2" delay={0.4 + i * 0.06} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </SkeletonPage>
  )
}
