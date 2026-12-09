"use client";

import { useEffect } from "react";

/** Previous and next buttons for a horizontal rail. Scroll is native; this only nudges it.
 * With start="end" the rail opens at its newest end. */
export function RailButtons({ target, tone = "light", start = "end" }: { target: string; tone?: "light" | "dark"; start?: "start" | "end" }) {
  const go = (dir: 1 | -1) => {
    const el = document.getElementById(target);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.8, 640), behavior: reduce ? "auto" : "smooth" });
  };
  useEffect(() => {
    // Open the rail at its newest end so the latest fixtures are in view first.
    const el = document.getElementById(target);
    if (el && start === "end") el.scrollLeft = el.scrollWidth;
  }, [target, start]);
  const cls =
    tone === "dark"
      ? "grid size-12 place-items-center rounded-full border border-on-dark-faint text-on-dark transition-colors duration-200 hover:bg-on-dark hover:text-ink"
      : "grid size-12 place-items-center rounded-full border border-ink/25 text-ink transition-colors duration-200 hover:bg-ink hover:text-paper-card";
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => go(-1)} className={cls} aria-label="Scroll back" aria-controls={target}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M16 10H4M9 5l-5 5 5 5" /></svg>
      </button>
      <button type="button" onClick={() => go(1)} className={cls} aria-label="Scroll forward" aria-controls={target}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 10h12M11 5l5 5-5 5" /></svg>
      </button>
    </div>
  );
}
