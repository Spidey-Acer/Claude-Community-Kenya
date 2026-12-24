"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { wavePath } from "@/lib/home/wave";
import { SiteImage } from "./kit/SiteImage";
import { WaveLines } from "./Wave";
import type { FlagCloth } from "./FlagCloth";
import home from "./Home.module.css";
import styles from "./PhotoFlag.module.css";

const ROWS = 3;
/** The full archive spans 16 columns. The live flag needs just four. */
const MIN_COLUMNS = 16;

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
    const stride = Math.max(1, Math.floor(count / ROWS));
    return Array.from({ length: Math.max(count, MIN_COLUMNS) }, (_, i) =>
      Array.from({ length: ROWS }, (_, row) => photos[(i + row * stride) % count]),
    );
  }
  const columns = Math.ceil(count / ROWS);
  return Array.from({ length: columns }, (_, i) =>
    Array.from({ length: ROWS }, (_, row) => photos[(row * columns + i) % count]),
  );
}

const reducedMotion = "(prefers-reduced-motion: reduce)";
function subscribe(change: () => void) {
  const query = window.matchMedia(reducedMotion);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

function preferStill() {
  const { connection } = navigator as Navigator & { connection?: { saveData: boolean } };
  return window.matchMedia(reducedMotion).matches || !!connection?.saveData;
}

/** Run once the page has loaded and the browser has nothing better to do. */
function whenIdle(run: () => void) {
  let cancel = () => window.removeEventListener("load", wait);
  function wait() {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      cancel = () => window.cancelIdleCallback(id);
    } else {
      const id = setTimeout(run, 1500);
      cancel = () => clearTimeout(id);
    }
  }
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return () => cancel();
}

type Props = {
  photos: readonly string[];
  label: string;
  children?: ReactNode;
  cue?: ReactNode;
  footer?: ReactNode;
};

export function PhotoFlag({ photos, label, children, cue, footer }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const clip = useId();
  const still = useSyncExternalStore(subscribe, preferStill, () => true);
  const [motion, setMotion] = useState<"auto" | "playing" | "paused">("auto");
  // An explicit opt-in only applies to the current reduced-motion session.
  // Turning reduction on again must always give the reader a still frame.
  if (!still && motion === "playing") setMotion("auto");
  const playing = motion === "playing" || (motion === "auto" && !still);
  const distinct = [...new Set(photos)];
  const canWave = distinct.length >= ROWS;

  // Freeze before hydration, out of view, and while the tab is hidden. These
  // suspensions never undo a manual pause or a reduced-motion preference.
  useEffect(() => {
    const el = frame.current;
    if (!el || !canWave) return;
    let inView = !("IntersectionObserver" in window);
    function update() {
      el?.toggleAttribute("data-visible", inView && !document.hidden);
    }
    const observer = inView ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer?.observe(el);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [canWave]);

  // The server's tiles stay the first paint, the label and the fallback. The
  // cloth is fetched later, and never for a reader who asked for a still.
  const [Cloth, setCloth] = useState<typeof FlagCloth | null>(null);
  const [draped, setDraped] = useState(false);
  if (still && Cloth) {
    setCloth(null);
    setDraped(false);
  }
  useEffect(() => {
    if (still || !canWave) return;
    let wanted = true;
    const cancel = whenIdle(() => {
      import("./FlagCloth").then(cloth => { if (wanted) setCloth(() => cloth.FlagCloth); }, () => {});
    });
    return () => {
      wanted = false;
      cancel();
    };
  }, [still, canWave]);
  const drape = useCallback(() => setDraped(true), []);
  const strike = useCallback(() => {
    setCloth(null);
    setDraped(false);
  }, []);

  const columns = flagColumns(photos).slice(0, 4);
  const curve = wavePath(1, 0.085, -0.07, 0.115);
  return (
    <>
      <div className={styles.frame} role={distinct.length ? "img" : undefined}
        aria-label={distinct.length ? label : undefined} ref={frame}
        data-cloth={draped || undefined}
        data-motion={canWave ? playing ? "playing" : "paused" : undefined}>
        {!distinct.length ? <WaveLines className="text-clay-light/30" /> : !canWave ? (
          <div className="absolute inset-0 flex">
            {distinct.map((src) => (
              <div key={src} className="relative flex-1">
                <SiteImage filteredPhoto src={src} alt={label} fill sizes="100vw" preload className="object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <svg width="0" height="0" aria-hidden="true">
              <defs>
                <clipPath id={clip} clipPathUnits="objectBoundingBox"><path d={curve + "V1H0Z"} /></clipPath>
              </defs>
            </svg>
            {[0, 1, 2].map((row) => (
              <div key={row} data-row className={styles.row} style={row ? { clipPath: "url(#" + clip + ")" } : undefined}>
                <div className={styles.track}>
                  {columns.map((column, index) => (
                    <div key={index} className={styles.tile}>
                      <SiteImage
                        filteredPhoto src={column[row]} alt="" fill
                        sizes="(max-width: 639px) 65vw, (max-width: 1023px) 43vw, 33vw"
                        preload={row < 2 && index < 2}
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
                {row > 0 && (
                  <svg className={styles.seam} viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                    <path d={curve} fill="none" stroke="currentColor" strokeWidth="5" vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
              </div>
            ))}
          </>
        )}
      </div>
      {Cloth && <Cloth frame={frame} playing={playing} shown={draped} onShow={drape} onFail={strike} />}
      {/* Stream the image layer first, while keeping the keyboard order
          of the server-rendered invitation ahead of the motion control. */}
      {children}
      {(cue || canWave || footer) && (
        <div className={home.controls}>
          {cue}
          {canWave && (
            <button type="button" className={styles.control}
              onClick={() => setMotion(playing ? "paused" : still ? "playing" : "auto")}>
              {playing ? <Pause aria-hidden="true" size={16} /> : <Play aria-hidden="true" size={16} />}
              {playing ? "Pause" : "Play"}<span className="sr-only"> photos</span>
            </button>
          )}
          {footer}
        </div>
      )}
    </>
  );
}
