/**
 * Print: a real photo on white stock, with its caption below it on the page.
 * `flat` is for grids of small prints; one or two large ones stand posed.
 */

import { SiteImage } from "../kit/SiteImage";
import { Slab } from "../kit/Slab";
import { META } from "../kit/tokens";
import styles from "./Inner.module.css";

interface PrintProps {
  src: string;
  alt: string;
  caption?: string;
  /** Tailwind aspect class; the frame holds its shape while the photo loads. */
  aspect?: string;
  flat?: boolean;
  sheets?: 0 | 1 | 2;
  sizes: string;
  unoptimized?: boolean;
}

export function Print({ src, alt, caption, aspect = "aspect-[4/3]", flat, sheets, sizes, unoptimized }: PrintProps) {
  return (
    <figure data-slab-group="">
      <Slab form="print" flat={flat} sheets={sheets} className={styles.frame}>
        <div className={`${styles.photo} ${aspect}`}>
          <SiteImage filteredPhoto src={src} alt={alt} fill sizes={sizes} unoptimized={unoptimized} className="object-cover" />
        </div>
      </Slab>
      {caption && <figcaption className={`${META} mt-4`}>{caption}</figcaption>}
    </figure>
  );
}
