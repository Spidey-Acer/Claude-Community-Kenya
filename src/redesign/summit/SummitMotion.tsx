"use client";

/**
 * Summit Season motion host for the home page.
 * - One Lenis instance (lerp 0.12), desktop fine pointers only, never with reduced motion.
 *   It pauses while the splash holds the page (html.scroll-locked) and while a modal, drawer or the search
 *   palette is open (html.modal-open, set by useScrollLock). Wheel and touch inside a dialog are left to the browser.
 * - Generic [data-reveal] scenes: rise and fade, scrubbed from "top 80%" to "bottom 60%".
 * Every scene lives in a gsap.matchMedia/context and is reverted on unmount.
 */
import { useEffect } from "react";
import Lenis from "lenis";
import { motion, EASE, MQ, SCRUB } from "@/redesign/lib/motion";

let current: Lenis | null = null;
/** The live Lenis instance on desktop, or null (touch, reduced motion, other pages). */
export const getLenis = () => current;

const SCROLL_KEYS = new Set(["Home", "End", "PageUp", "PageDown", " ", "ArrowUp", "ArrowDown"]);
const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && Boolean(t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], dialog'));

export function SummitMotion() {
  useEffect(() => {
    const { gsap, ScrollTrigger } = motion();
    const mm = gsap.matchMedia();

    mm.add(MQ.desktop, () => {
      const lenis = new Lenis({
        lerp: 0.12,
        smoothWheel: true,
        // Never take wheel or touch from inside an overlay: its own panels scroll natively.
        prevent: (node) => Boolean(node.closest?.('[role="dialog"], [role="alertdialog"], dialog, [cmdk-root], [data-lenis-prevent]')),
      });
      current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      // Keyboard scrolling is native. Drop any wheel glide still in flight first, or Lenis would pull the
      // page back towards its old target (Home could stop part way down). Home and End go all the way.
      const onKey = (e: KeyboardEvent) => {
        if (!SCROLL_KEYS.has(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isEditable(e.target)) return;
        if (lenis.isStopped) return;
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          lenis.scrollTo(e.key === "Home" ? 0 : lenis.limit, { duration: 0.9 });
          return;
        }
        if (lenis.isScrolling === "smooth") {
          lenis.stop();
          lenis.start();
        }
      };
      window.addEventListener("keydown", onKey);
      const raf = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      const html = document.documentElement;
      const sync = () => (html.classList.contains("scroll-locked") || html.classList.contains("modal-open") ? lenis.stop() : lenis.start());
      sync();
      const mo = new MutationObserver(sync);
      mo.observe(html, { attributes: true, attributeFilter: ["class"] });
      return () => {
        mo.disconnect();
        window.removeEventListener("keydown", onKey);
        if (current === lenis) current = null;
        gsap.ticker.remove(raf);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });

    mm.add(MQ.full, () => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 40, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, ease: EASE.reveal, scrollTrigger: { trigger: el, start: SCRUB.start, end: "top 55%", scrub: SCRUB.scrub } },
        );
      });
    });

    // Fonts and lazy images change layout; measure again once they settle.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh);
    return () => {
      window.removeEventListener("load", refresh);
      mm.revert();
    };
  }, []);

  return null;
}
