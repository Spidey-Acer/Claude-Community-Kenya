"use client";

/**
 * Stats strip: verified figures from the live site that count up once when first seen.
 * The server renders the final numbers, so no-JS and reduced-motion readers see them as is.
 */
import { useEffect, useRef } from "react";

export type StatItem = { value: number; suffix?: string; label: string; source: string };

export function StatsStrip({ stats }: { stats: StatItem[] }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nums = Array.from(el.querySelectorAll<HTMLElement>("[data-count]"));
    nums.forEach((n) => (n.textContent = "0"));
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const dur = 1200;
        // Reveal ease, cubic-bezier(.16,1,.3,1), approximated with an exponential ease-out.
        const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / dur);
          nums.forEach((n) => (n.textContent = String(Math.round(Number(n.dataset.count) * ease(t)))));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      nums.forEach((n) => (n.textContent = n.dataset.count ?? ""));
    };
  }, []);

  return (
    <section aria-label="The community in numbers" className="cck-grain-dark relative overflow-hidden bg-claude-black text-on-dark">
      {/* Figma Config touch: halftone field, bracketed cells, big numbers, small mono-free labels. */}
      <div aria-hidden="true" className="cck-halftone pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]" />
      <div ref={root} className="relative mx-auto grid max-w-7xl grid-cols-2 gap-3 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div key={s.label} className="cck-brackets group p-5 text-on-dark transition-colors duration-300 hover:text-claude-orange sm:p-7">
            <p className="flex items-center gap-2 text-[11px] font-medium uppercase text-on-dark-faint">
              <span aria-hidden="true" className="size-1.5 bg-claude-orange" />0{i + 1}
            </p>
            <p className="cck-poster mt-5 text-[clamp(72px,9vw,150px)] tabular-nums">
              <span data-count={s.value}>{s.value}</span>
              {s.suffix && <span className="text-claude-orange">{s.suffix}</span>}
            </p>
            <p className="mt-4 text-[15px] font-medium text-on-dark">{s.label}</p>
            <p className="mt-1 text-[12px] text-on-dark-faint">{s.source}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
