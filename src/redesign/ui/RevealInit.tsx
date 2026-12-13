"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { register } from "@/components/karibu/motion/observer";

/**
 * Registers every [data-reveal] element on the page with the shared reveal observer.
 * The home page animates these with GSAP (SummitMotion), but other pages had no code that
 * added `.in-view`, so their reveal content (for example the team portraits) stayed invisible.
 */
export function RevealInit() {
  const pathname = usePathname();
  useEffect(() => {
    const scan = () => document.querySelectorAll("[data-reveal]:not(.in-view)").forEach((el) => register(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [pathname]);
  return null;
}
