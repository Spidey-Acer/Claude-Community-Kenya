/**
 * Masthead: the opening block of an inner page. Eyebrow, the page's one h1, a
 * lead paragraph, and an optional media node (a photo) beside it on wide
 * screens. Server component. `flush` drops the outer padding for guide pages
 * that already sit inside a padded section.
 */

import type { ReactNode } from "react";
import { EYEBROW, H1, LEAD, WRAP } from "./tokens";

interface MastheadProps {
  /** Optional small label above the h1; the rebuilt pages leave it out. */
  eyebrow?: string;
  title: ReactNode;
  lead?: string;
  /** A photo; give it `fill` and let the frame size it. */
  media?: ReactNode;
  flush?: boolean;
  /** Anything that belongs under the lead, such as in-page links. */
  children?: ReactNode;
}

export function Masthead({ eyebrow, title, lead, media, flush = false, children }: MastheadProps) {
  const layout = media ? "grid items-center gap-10 lg:grid-cols-2" : "";
  return (
    <header className={flush ? "" : `${WRAP} py-12 sm:py-16`}>
      <div data-hero-rise="" className={layout}>
        <div>
          {eyebrow && <p className={`${EYEBROW} mb-4 font-medium`}>{eyebrow}</p>}
          <h1 className={`${H1} mb-4 max-w-[820px]`}>{title}</h1>
          {lead && <p className={`${LEAD} max-w-[620px]`}>{lead}</p>}
          {children}
        </div>
        {media && (
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--card-radius)] border border-sand lg:aspect-[5/4]">{media}</div>
        )}
      </div>
    </header>
  );
}
