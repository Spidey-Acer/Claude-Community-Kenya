"use client";

import { useEffect } from "react";

const POSED_TILT = 8;
const FLAT_TILT = 2;

/** The object under the pointer, or the picture its row or article belongs to. */
function slabAt(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>("[data-slab]") ??
    target.closest("[data-slab-group]")?.querySelector<HTMLElement>("[data-slab]") ?? null;
}

function release(slab: HTMLElement | null) {
  if (!slab) return;
  for (const name of ["--tilt-x", "--tilt-y", "--lift"]) slab.style.removeProperty(name);
}

/**
 * One listener for every Slab on the page. A mouse or pen tilts the slab under
 * it; touch, reduced motion and Save-Data leave every object in its resting pose.
 */
export function SlabMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) {
      root.dataset.still = "";
      return () => { delete root.dataset.still; };
    }
    const allowed = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let active: HTMLElement | null = null;
    let frame = 0;

    function move(event: PointerEvent) {
      if (event.pointerType === "touch" || !allowed.matches) return;
      const { target, clientX, clientY } = event;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const slab = slabAt(target);
        if (slab !== active) release(active);
        active = slab;
        if (!slab) return;
        const box = slab.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width) * 2 - 1));
        const y = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height) * 2 - 1));
        const max = slab.dataset.slab === "flat" ? FLAT_TILT : POSED_TILT;
        slab.dataset.lifted = "";
        slab.style.setProperty("--tilt-x", `${(-y * max).toFixed(2)}deg`);
        slab.style.setProperty("--tilt-y", `${(x * max).toFixed(2)}deg`);
        slab.style.setProperty("--lift", "1");
      });
    }
    function settle() {
      cancelAnimationFrame(frame);
      release(active);
      active = null;
    }
    document.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", settle);
    allowed.addEventListener("change", settle);
    return () => {
      settle();
      document.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", settle);
      allowed.removeEventListener("change", settle);
    };
  }, []);
  return null;
}
