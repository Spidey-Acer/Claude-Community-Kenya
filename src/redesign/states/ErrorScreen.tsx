"use client";

/**
 * Full-page error surface for error.tsx, not-found.tsx and global-error.tsx.
 * It shows the same friendly copy as the modal, in page form, so it also works without JavaScript-driven dialogs.
 */
import Link from "next/link";
import { friendly, type ErrorKind } from "@/redesign/lib/errors";
import { BeadRing, Contours, KikoiRule } from "@/redesign/patterns/Patterns";

export function ErrorScreen({ kind, onRetry, code }: { kind: ErrorKind; onRetry?: () => void; code?: string }) {
  const e = friendly(kind);
  return (
    <section className="relative isolate overflow-hidden bg-paper">
      <Contours className="pointer-events-none absolute -right-40 -top-40 -z-10 size-[900px]" />
      <div className="mx-auto grid min-h-[72vh] max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.26em] text-clay">{e.kicker}</p>
          <h1 className="mt-5 text-5xl leading-[1.02] text-ink sm:text-7xl">{e.title}.</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">{e.message}</p>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink">{e.next}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            {onRetry ? (
              <button type="button" onClick={onRetry} className="inline-flex h-12 items-center rounded-full bg-clay px-7 font-semibold text-paper-card hover:bg-clay-dark">
                {e.primary}
              </button>
            ) : (
              <Link href="/" className="inline-flex h-12 items-center rounded-full bg-clay px-7 font-semibold text-paper-card hover:bg-clay-dark">Go home</Link>
            )}
            <Link href="/events" className="inline-flex h-12 items-center rounded-full border-[1.5px] border-ink/70 px-6 font-semibold text-ink hover:bg-ink hover:text-paper-card">Events</Link>
            <Link href="/resources" className="inline-flex h-12 items-center rounded-full px-5 font-semibold text-clay hover:underline">Learn</Link>
          </div>
          {code && <p className="mt-8 font-mono text-xs text-ink-muted">Reference for the volunteers: {code}</p>}
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-md">
          <BeadRing size={440} className="h-full w-full" spin />
          <div className="absolute inset-0 grid place-items-center">
            <span className="rounded-full bg-paper-card px-6 py-3 font-display text-3xl text-ink shadow-[var(--shadow-lift)]">
              {kind === "not-found" ? "404" : kind === "offline" ? "Offline" : "Sorry"}
            </span>
          </div>
        </div>
      </div>
      <KikoiRule />
    </section>
  );
}
