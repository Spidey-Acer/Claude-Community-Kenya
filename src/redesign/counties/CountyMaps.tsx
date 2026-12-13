"use client";

/**
 * Where we meet: Kisumu, Nairobi and Mombasa county maps on tilted 3D planes, joined by a bee's-flight
 * route that draws in on scroll. On each county a photo card stands up out of the map: Clawd fishing on
 * Lake Victoria, Clawd on top of KICC with binoculars, and Nyali Beach in Mombasa.
 * Reduced motion: everything shows in its final place with the route fully drawn.
 * Outlines: geoBoundaries KEN ADM1 (public domain). Photos and licences: src/data/countyScenes.ts.
 */
import { useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { counties } from "./countyGeometry";
import { beePath } from "./beePath";
import { countyScenes, type CountyScene } from "@/redesign/data/countyScenes";
import { motion, EASE, MQ } from "@/redesign/lib/motion";
import { Container } from "@/redesign/ui/Primitives";

const POSTER = { fontFamily: "var(--font-family-poster), var(--font-family-base), sans-serif", fontWeight: 500 } as const;
const LAYERS = 12;

/** Per county: plane size, where the block sits on the desktop stage, and the card shape. */
const LAYOUT: Record<CountyScene["key"], { plane: number; left: string; top: number; card: { w: number; ratio: number } }> = {
  kisumu: { plane: 390, left: "0%", top: 0, card: { w: 330, ratio: 1500 / 876 } },
  nairobi: { plane: 380, left: "35%", top: 200, card: { w: 236, ratio: 4 / 5 } },
  mombasa: { plane: 300, left: "69%", top: 440, card: { w: 310, ratio: 16 / 10 } },
};

function CountyPlane({ scene, index }: { scene: CountyScene; index: number }) {
  const c = counties[scene.key];
  const L = LAYOUT[scene.key];
  const vb = `-12 -12 ${c.w + 24} ${c.h + 24}`;
  const cx = ((c.city.x + 12) / (c.w + 24)) * 100;
  const cy = ((c.city.y + 12) / (c.h + 24)) * 100;
  return (
    <div
      data-cm-block={scene.key}
      className="cm-block relative z-[2] flex flex-col items-center lg:absolute"
      style={{ ["--plane" as string]: `${L.plane}px`, ["--left" as string]: L.left, ["--top" as string]: `${L.top}px` }}
    >
      <div className="cm-scene relative w-full" style={{ ["--card-w" as string]: `${L.card.w}px`, ["--card-ratio" as string]: String(L.card.ratio) }}>
        <div data-cm-rise className="cm-rise">
          <div className="cm-plane relative" style={{ aspectRatio: `${c.w + 24} / ${c.h + 24}` }}>
            {/* Cast shadow on the page, then the slab sides, then the top face. */}
            <svg aria-hidden="true" viewBox={vb} className="cm-shadow absolute inset-0 h-full w-full overflow-visible">
              <path d={c.d} fill="var(--cm-cast)" />
            </svg>
            {Array.from({ length: LAYERS }, (_, k) => (
              <svg key={k} aria-hidden="true" viewBox={vb} className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: `translateZ(${-(LAYERS - k) * 1.5}px)` }}>
                <path d={c.d} fill={k === 0 ? "var(--cm-side-deep)" : "var(--cm-side)"} />
              </svg>
            ))}
            <svg aria-hidden="true" viewBox={vb} className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: "translateZ(0.5px)" }}>
              <defs>
                <pattern id={`cm-dots-${scene.key}`} width="22" height="22" patternUnits="userSpaceOnUse">
                  <circle cx="11" cy="11" r="2.4" fill="var(--cm-dot)" />
                </pattern>
                <clipPath id={`cm-clip-${scene.key}`}><path d={c.d} /></clipPath>
              </defs>
              <path d={c.d} fill="var(--cm-face)" />
              <rect x="-12" y="-12" width={c.w + 24} height={c.h + 24} fill={`url(#cm-dots-${scene.key})`} clipPath={`url(#cm-clip-${scene.key})`} />
              <path d={c.d} fill="none" stroke="var(--clay)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              <circle cx={c.city.x} cy={c.city.y} r={26} fill="none" stroke="var(--clay)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="cm-pulse" />
              <circle cx={c.city.x} cy={c.city.y} r={11} fill="var(--clay)" />
            </svg>
            <span data-cm-dot={scene.key} aria-hidden="true" className="absolute size-1" style={{ left: `${cx}%`, top: `${cy}%`, transform: "translate(-50%, -50%) translateZ(1px)" }} />
            {/* The photo card stands up out of the map at the city. */}
            <figure
              data-cm-card={scene.key}
              className="cm-card absolute m-0"
              style={{ left: `${cx}%`, top: `${cy}%`, width: "var(--card-w)", aspectRatio: String(L.card.ratio) }}
            >
              <div className="relative h-full w-full overflow-hidden rounded-[14px] bg-sand shadow-[0_30px_60px_-30px_rgba(0,0,0,0.65)] ring-1 ring-black/10">
                <Image src={scene.src} alt={scene.alt} fill sizes={`${L.card.w * 2}px`} className="object-cover" style={{ objectPosition: scene.focus }} priority={index === 0} />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-sm">{scene.code}</span>
              </div>
              <span aria-hidden="true" className="cm-stem absolute left-1/2 top-full h-6 w-px -translate-x-1/2 bg-clay" />
            </figure>
          </div>
        </div>
      </div>

      <div className="cm-label relative z-10 mt-4 w-full max-w-[22rem] text-center lg:mt-2 lg:text-left">
        <p className="flex items-baseline justify-center gap-3 lg:justify-start">
          <span className="cck-poster text-[56px] leading-none text-ink" style={POSTER}>{scene.code}</span>
          <span className="text-[13px] font-medium uppercase tracking-[0.16em] text-ink-muted">{scene.county}</span>
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{scene.line}</p>
      </div>
    </div>
  );
}

export function CountyMaps() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const { gsap, ScrollTrigger } = motion();
    const stage = el.querySelector<HTMLElement>("[data-cm-stage]")!;
    const route = el.querySelectorAll<SVGPathElement>("[data-cm-route]");
    const rises = Array.from(el.querySelectorAll<HTMLElement>("[data-cm-rise]"));

    /** Measure with the entrance transforms cleared, so positions are the final ones. */
    const settled = <T,>(fn: () => T): T => {
      const saved = rises.map((r) => [r.style.transform, r.style.opacity, r.style.visibility] as const);
      rises.forEach((r) => { r.style.transform = "none"; r.style.opacity = "1"; r.style.visibility = "visible"; });
      const out = fn();
      rises.forEach((r, i) => { [r.style.transform, r.style.opacity, r.style.visibility] = saved[i]; });
      return out;
    };

    const measure = () =>
      settled(() => {
        const sr = stage.getBoundingClientRect();
        const pts = ["kisumu", "nairobi", "mombasa"].map((k) => {
          const r = el.querySelector(`[data-cm-dot="${k}"]`)!.getBoundingClientRect();
          return { x: r.left + r.width / 2 - sr.left, y: r.top + r.height / 2 - sr.top };
        });
        const mobile = sr.width < 900;
        const d = beePath(pts, { wobble: mobile ? 26 : 46, loop: mobile ? 18 : 30 });
        route.forEach((p) => p.setAttribute("d", d));
      });

    measure();
    const ro = new ResizeObserver(() => { measure(); ScrollTrigger.refresh(); });
    ro.observe(stage);
    ScrollTrigger.addEventListener("refreshInit", measure);

    const mm = gsap.matchMedia();
    mm.add(MQ.full, () => {
      // Each map rises out of the page: from lying flat to its tilted plane.
      rises.forEach((r) => {
        gsap.fromTo(r, { rotateX: -52, y: 60, autoAlpha: 0 }, { rotateX: 0, y: 0, autoAlpha: 1, duration: 1.2, ease: EASE.reveal, scrollTrigger: { trigger: r, start: "top 88%", toggleActions: "play none none reverse" } });
      });

      // The route draws in as you scroll through the stage.
      gsap.fromTo("[data-cm-route-reveal]", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: stage, start: "top 65%", end: "bottom 75%", scrub: 0.6 } });
    });

    return () => {
      ro.disconnect();
      ScrollTrigger.removeEventListener("refreshInit", measure);
      mm.revert();
    };
  }, []);

  return (
    <section ref={root} id="counties" aria-labelledby="counties-title" className="cm-root relative z-20 pb-14 pt-14 sm:pb-20 sm:pt-20">
      <Container>
        {/* The "Where we meet" text block was removed in round 7 at Chrisben's request; the heading stays for screen readers. */}
        <h2 id="counties-title" className="sr-only">Where we meet: Kisumu, Nairobi and Mombasa</h2>

        <div data-cm-stage className="cm-stage relative flex flex-col gap-16 lg:block lg:h-[1100px]">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible">
            <defs>
              <mask id="cm-route-mask" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="8000" height="8000">
                <path data-cm-route data-cm-route-reveal pathLength={1} strokeDasharray="1 1" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
              </mask>
            </defs>
            <path data-cm-route fill="none" stroke="var(--clay)" strokeWidth="2" strokeLinecap="round" strokeDasharray="1.5 9" mask="url(#cm-route-mask)" />
          </svg>
          {countyScenes.map((s, i) => <CountyPlane key={s.key} scene={s} index={i} />)}
        </div>
      </Container>
    </section>
  );
}
