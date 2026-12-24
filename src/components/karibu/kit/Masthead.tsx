/**
 * Masthead: the opening block of an inner page. Eyebrow, the page's one h1, a
 * lead paragraph, and an optional media node (a photo), framed as a print,
 * beside it on wide screens. Server component. `flush` drops the outer padding for guide pages
 * that already sit inside a padded section.
 */

import type { ReactNode } from "react";
import styles from "../inner/Inner.module.css";
import { Slab } from "./Slab";
import { EYEBROW, LEAD, WRAP } from "./tokens";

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
  const layout = media ? "grid items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-14" : "";
  return (
    <header className={flush ? "" : `${WRAP} pb-10 pt-10 sm:pb-14 sm:pt-16`}>
      <div data-hero-rise="" className={layout}>
        <div>
          {eyebrow && <p className={`${EYEBROW} mb-4`}>{eyebrow}</p>}
          <h1 className={`${flush ? styles.titleSmall : styles.title} mb-5 max-w-[860px] text-ink`}>{title}</h1>
          {lead && <p className={`${LEAD} max-w-[620px] sm:text-[1.125rem]`}>{lead}</p>}
          {children}
        </div>
        {media && (
          <Slab form="print" sheets={1} className={styles.lead}>
            <div className={`${styles.photo} aspect-[4/3] lg:aspect-[5/4]`}>{media}</div>
          </Slab>
        )}
      </div>
    </header>
  );
}
