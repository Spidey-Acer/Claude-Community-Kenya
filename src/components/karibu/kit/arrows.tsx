/**
 * Draws the "→" people type into titles and posts as an icon. The site's
 * faces are loaded without that glyph, so the browser would borrow one from
 * Arial or Times. A screen reader still reads the character.
 */

import { Fragment, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

export function withArrows(text: string): ReactNode {
  if (!text.includes("→")) return text;
  return text.split("→").map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          <ArrowRight aria-hidden="true" className="inline size-[.85em] align-[-.08em]" />
          <span className="sr-only">→</span>
        </>
      )}
      {part}
    </Fragment>
  ));
}
