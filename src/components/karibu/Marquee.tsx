/**
 * Marquee: the clay band that sits above the nav on every Karibu page.
 *
 * Static, despite the name (kept so the import site does not churn). It used
 * to scroll on an infinite CSS loop; Peter's ruling on 2026-09-06 was that a
 * moving strip reads as amateur, so the band holds still. It now carries one
 * live sentence in the display italic (see `band-copy.ts` for the three
 * states) instead of a row of caps-and-separators phrases.
 *
 * The link, when there is one, is plain at rest and
 * underlines on hover and keyboard focus. The `.karibu :focus-visible` ring is
 * clay on clay here, so the band overrides it with its own darker token.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { BandCopy } from "@/components/karibu/band-copy";

export function Marquee({ text, href, linkText }: BandCopy) {
  return (
    <div data-marquee className="hidden border-b border-band-bg-hover bg-band-bg lg:block">
      <p className="mx-auto flex max-w-[1180px] items-center justify-center gap-2.5 px-4 py-[7px] text-center font-display-italic text-[15px] font-light italic leading-[1.35] text-on-band sm:px-6 sm:text-[17px] md:px-10">
        <span>
          {text}
          {href && linkText && (
            <Link
              href={href}
              className="text-on-band underline-offset-[3px] hover:underline focus-visible:underline focus-visible:outline-on-band!"
            >
              {linkText}
              <ArrowRight aria-hidden="true" className="ml-1 inline size-[.9em] align-[-.1em]" />
            </Link>
          )}
        </span>
      </p>
    </div>
  );
}
