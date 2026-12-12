"use client";

/**
 * Summit Season motion system: one set of tokens for the whole home page.
 * (Values from world-class-references.md; rebuilt from scratch, no third-party code.)
 *
 *   Eases     editorial (.65,.05,.36,1)  ui (.4,0,.2,1)  cover (.85,0,.15,1)  reveal (.16,1,.3,1)
 *   Durations ui 0.2 to 0.3 s, reveals 0.6 to 0.8 s, cover 1 to 1.4 s
 *   Staggers  0.02 s per character, 0.07 s per line
 *   Scroll    reveals scrub from "top 80%" to "bottom 60%", scrub 0.6
 *   Smooth    one Lenis instance, lerp 0.12, desktop pointers only; native scroll on touch
 *   Reduced   no smooth scroll, no scrub, no parallax, no tilt; everything shows in place
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";

let ready = false;

export const EASE = {
  editorial: "cck-editorial",
  ui: "cck-ui",
  cover: "cck-cover",
  reveal: "cck-reveal",
} as const;

export const DUR = { ui: 0.25, reveal: 0.7, cover: 1.2 } as const;
export const STAGGER = { char: 0.02, line: 0.07 } as const;
export const SCRUB = { start: "top 80%", end: "bottom 60%", scrub: 0.6 } as const;

export function motion() {
  if (!ready && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, CustomEase);
    CustomEase.create(EASE.editorial, ".65,.05,.36,1");
    CustomEase.create(EASE.ui, ".4,0,.2,1");
    CustomEase.create(EASE.cover, ".85,0,.15,1");
    CustomEase.create(EASE.reveal, ".16,1,.3,1");
    ready = true;
  }
  return { gsap, ScrollTrigger };
}

/** Media queries used with gsap.matchMedia(). */
export const MQ = {
  full: "(prefers-reduced-motion: no-preference)",
  desktop: "(prefers-reduced-motion: no-preference) and (min-width: 1024px) and (pointer: fine)",
  reduced: "(prefers-reduced-motion: reduce)",
} as const;
