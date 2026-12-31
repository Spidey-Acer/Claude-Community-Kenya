"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NEW_YEAR } from "@/lib/new-year/new-year";
import { useNewYearClock } from "./useNewYearClock";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The way from the home page to the countdown. It lies over the top of the cover
 * photo, under the header, so the cover keeps its own height and layout. On wide
 * screens it keeps to the right, clear of the headline.
 */
export function NewYearPill({ serverNow }: { serverNow: number }) {
  const { hours, minutes, seconds, left } = useNewYearClock(serverNow, null);
  return (
    <Link
      href="/new-year"
      className="absolute left-1/2 top-[calc(var(--spacing-header)+.75rem)] z-40 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-band-bg px-5 font-inter text-small font-semibold text-on-band shadow-[var(--shadow-cast)] transition-colors hover:bg-band-bg-hover focus-visible:outline-on-band! sm:left-auto sm:right-5 sm:translate-x-0 md:right-10 lg:top-[5.5rem]"
    >
      {left > 0 ? (
        <span>
          {NEW_YEAR} in{" "}
          <span className="tabular-nums">{pad(hours)}:{pad(minutes)}:{pad(seconds)}</span>
        </span>
      ) : (
        <span>Happy New Year {NEW_YEAR}</span>
      )}
      <ArrowRight aria-hidden="true" className="size-4" />
      <span className="sr-only">Open the countdown</span>
    </Link>
  );
}
