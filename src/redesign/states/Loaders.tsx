/**
 * Kenyan-styled loading states, drawn only in brand tokens.
 * All motion stops under prefers-reduced-motion (see globals.css).
 */
import { cn } from "@/redesign/lib/format";
import { ClaudeThinking } from "@/redesign/ui/ClaudeThinking";


/** Kikoi-stripe progress bar for long waits. */
export function KikoiProgress({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-busy="true" className={cn("w-full overflow-hidden rounded-full bg-sand", className)}>
      <div className="kikoi skeleton-kikoi w-full" />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3.5", i === lines - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** A card skeleton with a kikoi top edge, matching event and showcase cards. */
export function SkeletonCard({ media = true }: { media?: boolean }) {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-[var(--radius-card)] border border-sand-2/70 bg-paper-card">
      <div className="kikoi h-1.5 opacity-60" />
      {media && <Skeleton className="aspect-[4/3] rounded-none" />}
      <div className="space-y-4 p-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-4/5" />
        <SkeletonText lines={2} />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6, media = true }: { count?: number; media?: boolean }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} media={media} />
      ))}
    </div>
  );
}

/** Full route skeleton used by loading.tsx files. */
export function PageSkeleton({ variant = "grid", title = "Loading" }: { variant?: "grid" | "article" | "list" | "form" | "dashboard"; title?: string }) {
  return (
    <div className="min-h-[70vh]" aria-busy="true">
      <div className="relative overflow-hidden border-b border-sand-2/60 bg-paper-alt">
        <div className="mx-auto max-w-7xl px-5 pb-14 pt-16 sm:px-8">
          <ClaudeThinking size="lg" label={title === "Loading" ? "Loading..." : title} />
          <Skeleton className="mt-8 h-12 w-full max-w-xl" />
          <Skeleton className="mt-4 h-5 w-full max-w-md" />
        </div>
        <KikoiProgress className="absolute inset-x-0 bottom-0 h-1.5 rounded-none" label={title} />
      </div>
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        {variant === "grid" && <SkeletonGrid />}
        {variant === "list" && (
          <div className="space-y-4">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex gap-5 rounded-2xl border border-sand-2/70 bg-paper-card p-5">
                <Skeleton className="size-16 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-3"><Skeleton className="h-5 w-2/3" /><SkeletonText lines={2} /></div>
              </div>
            ))}
          </div>
        )}
        {variant === "article" && (
          <div className="mx-auto max-w-3xl space-y-6">
            <Skeleton className="aspect-[16/8] w-full rounded-3xl" />
            <SkeletonText lines={5} />
            <SkeletonText lines={4} />
          </div>
        )}
        {variant === "form" && (
          <div className="mx-auto max-w-xl space-y-5 rounded-3xl border border-sand-2/70 bg-paper-card p-8">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 w-full" /></div>
            ))}
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        )}
        {variant === "dashboard" && (
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-6"><Skeleton className="h-40 w-full rounded-3xl" /><SkeletonGrid count={4} media={false} /></div>
            <Skeleton className="h-96 w-full rounded-3xl" />
          </div>
        )}
      </div>
    </div>
  );
}
