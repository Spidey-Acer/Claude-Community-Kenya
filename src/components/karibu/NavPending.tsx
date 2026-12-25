"use client";

/**
 * A small sign on a main-navigation link whose page is slow to arrive. Goes
 * inside a `next/link`, which is what `useLinkStatus` reads. Nothing shows for
 * the first 300 ms, so a quick page never flickers.
 */

import { useEffect, useState } from "react";
import { useLinkStatus } from "next/link";

const PENDING_HREFS = new Set(["/events", "/showcase", "/blog"]);
const DELAY_MS = 300;

function Sign({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setSlow(true), DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);

  // The live region is always there, so its text is announced when it appears.
  return (
    <span role="status" className="pointer-events-none absolute right-1 top-1.5">
      {slow && (
        <>
          <span aria-hidden="true" className="block size-2 animate-pulse rounded-full bg-clay motion-reduce:animate-none" />
          <span className="sr-only">Loading {label}</span>
        </>
      )}
    </span>
  );
}

export function NavPending({ href, label }: { href: string; label: string }) {
  return PENDING_HREFS.has(href) ? <Sign label={label} /> : null;
}
