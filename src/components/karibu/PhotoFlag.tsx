"use client";

/**
 * PhotoFlag: the home hero's waving ribbon of real event photos.
 *
 * The photos sit in square tiles, three to a column. The ribbon drifts left
 * forever and each column rises, tilts and shades in turn, so the whole strip
 * ripples like a flag (the motion lives in PhotoFlag.module.css). The track
 * holds the columns twice so the loop has no seam; the second copy is hidden
 * from assistive tech.
 *
 * Moving content that runs past five seconds needs a way to stop it (WCAG
 * 2.2.2), so a Pause / Play button sits under the ribbon. With
 * prefers-reduced-motion the ribbon starts paused, frozen in a still curve,
 * and the button offers Play.
 *
 * The ribbon is one labelled image: the tiles are decorative on their own
 * (alt=""), and the label says what the whole thing shows.
 */

import { BrandPattern } from "./kit/BrandPattern";
import { SiteImage } from "./kit/SiteImage";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./PhotoFlag.module.css";

/** Tiles per column. */
const ROWS = 3;
/** Row offsets into the photo list, chosen so no photo repeats across a column or its neighbours. */
const ROW_OFFSETS = [0, 5, 11] as const;
/** Columns in one ripple cycle (the nth-child(16n+k) delays in the CSS); fewer would leave a gap on wide screens. */
const MIN_COLUMNS = 16;

/** The top tile of the first few columns loads eagerly: one of them can be the page's largest paint. */
const PRELOAD_COLUMNS = 4;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the visitor asked for less motion. Always false on the server. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/**
 * Splits the photo list into columns of ROWS tiles.
 *
 * A list long enough to fill MIN_COLUMNS columns is laid out row by row, so
 * every photo shows once: row r takes photos r * columns onward. A shorter
 * list makes one column per photo, each taking the photos at i + each row
 * offset. Repeat short sets to fill the viewport when many photos are hidden.
 */
export function flagColumns(photos: readonly string[]): string[][] {
  const count = photos.length;
  if (count === 0) return [];
  if (count < ROWS * MIN_COLUMNS) {
    return Array.from({ length: Math.max(count, MIN_COLUMNS) }, (_, i) =>
      ROW_OFFSETS.map((offset) => photos[(i + offset) % count]),
    );
  }
  const columns = Math.ceil(count / ROWS);
  return Array.from({ length: columns }, (_, i) =>
    Array.from({ length: ROWS }, (_, row) => photos[(row * columns + i) % count]),
  );
}

type Motion = "auto" | "playing" | "paused";

interface PhotoFlagProps {
  /** Image paths, all cleared for public use. */
  photos: readonly string[];
  /** What the whole ribbon shows, read by screen readers. */
  label: string;
  /** Anything to show beside the Pause button, such as the photo removal link. */
  footer?: ReactNode;
  /** Extra classes for the row under the ribbon, such as side padding when the ribbon runs edge to edge. */
  controlsClassName?: string;
}

export function PhotoFlag({ photos, label, footer, controlsClassName = "" }: PhotoFlagProps) {
  const [motion, setMotion] = useState<Motion>("auto");
  const reduced = usePrefersReducedMotion();
  const playing = motion === "playing" || (motion === "auto" && !reduced);
  const distinct = [...new Set(photos)];

  if (distinct.length < ROWS) {
    return (
      <div className={controlsClassName}>
        <div className="relative mb-2 flex h-32 overflow-hidden rounded-card sm:h-48 lg:h-96">
          {distinct.length === 0 ? <BrandPattern seed="community" /> : distinct.map((src) => (
            <div className="relative flex-1" key={src}>
              <SiteImage filteredPhoto src={src} alt={label} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          ))}
        </div>
        {footer}
      </div>
    );
  }

  const columns = flagColumns(photos);
  return (
    <div className={styles.root} data-motion={motion}>
      <div className={styles.viewport} role="img" aria-label={label}>
        <div className={styles.track}>
          {[0, 1].map((copy) =>
            columns.map((column, i) => (
              <div key={`${copy}-${i}`} className={styles.column} aria-hidden={copy === 1 ? true : undefined}>
                {column.map((src, row) => (
                  <div key={row} className={styles.tile}>
                    <SiteImage
                      filteredPhoto
                      src={src}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 148px, 92px"
                      preload={copy === 0 && i < PRELOAD_COLUMNS && row === 0}
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            )),
          )}
        </div>
      </div>
      <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 ${controlsClassName}`}>
        <button
          type="button"
          onClick={() => setMotion(playing ? "paused" : "playing")}
          className="inline-flex min-h-11 items-center gap-2 rounded-full font-inter text-small font-semibold text-on-panel-dark transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light focus-visible:ring-offset-2 focus-visible:ring-offset-panel-dark"
        >
          {playing ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
          {playing ? "Pause" : "Play"}
          <span className="sr-only"> photos</span>
        </button>
        {footer}
      </div>
    </div>
  );
}
