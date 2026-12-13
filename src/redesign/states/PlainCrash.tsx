"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * The page people see when a screen crashes.
 * The real error stays in the console. This page never prints it.
 */
export function PlainCrash({
  error,
  reset,
  homeHref = "/",
  homeLabel = "Go home",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper px-6 py-16 text-ink">
      <div className="w-full max-w-md text-center">
        <h1 className="text-4xl leading-tight text-ink">This page got stuck.</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">We could not open it. You did not do anything wrong.</p>
        <p className="mt-2 text-lg leading-relaxed text-ink">Try again. If it is still stuck, go back.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-12 items-center rounded-full bg-clay px-7 font-semibold text-paper-card hover:bg-clay-dark"
          >
            Try again
          </button>
          <Link
            href={homeHref}
            className="inline-flex h-12 items-center rounded-full border border-ink/30 px-6 font-semibold text-ink hover:bg-ink hover:text-paper-card"
          >
            {homeLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
