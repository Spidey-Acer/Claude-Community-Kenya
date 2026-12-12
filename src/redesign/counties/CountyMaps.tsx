"use client";

/**
 * Where we meet: Kisumu, Nairobi and Mombasa county maps on tilted 3D planes, joined by a bee's-flight
 * route that draws in on scroll. On each county a photo card stands up out of the map with Clawd in it:
 * fishing on Lake Victoria, on top of KICC with binoculars, and water-skiing off Nyali Beach.
 * As the section scrolls away, the skiing Clawd jumps off the Mombasa card, lands on the Indian Ocean
 * band, carves back across it and sinks as it skis into the next section (GSAP ScrollTrigger, scrubbed).
 * Reduced motion: everything shows in its final place, the route fully drawn and Clawd on the Mombasa card.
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
        <p className="mt-2 text-[12.5px] text-ink-faint">
          {scene.doing}. Photo:{" "}
          <a href={scene.credit.source} target="_blank" rel="noreferrer" className="underline decoration-ink/25 underline-offset-2 hover:text-clay">{scene.credit.author}</a>
          , <a href={scene.credit.licenceUrl} target="_blank" rel="noreferrer" className="underline decoration-ink/25 underline-offset-2 hover:text-clay">{scene.credit.licence}</a>
        </p>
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
    const skier = el.querySelector<HTMLElement>("[data-cm-skier]")!;
    const body = el.querySelector<HTMLElement>("[data-cm-skier-body]")!;
    const sea = el.querySelector<HTMLElement>("[data-cm-sea]")!;
    const mbaCard = el.querySelector<HTMLElement>('[data-cm-card="mombasa"]')!;
    const rises = Array.from(el.querySelectorAll<HTMLElement>("[data-cm-rise]"));

    /** Measure with the entrance transforms cleared, so positions are the final ones. */
    const settled = <T,>(fn: () => T): T => {
      const saved = rises.map((r) => [r.style.transform, r.style.opacity, r.style.visibility] as const);
      rises.forEach((r) => { r.style.transform = "none"; r.style.opacity = "1"; r.style.visibility = "visible"; });
      const out = fn();
      rises.forEach((r, i) => { [r.style.transform, r.style.opacity, r.style.visibility] = saved[i]; });
      return out;
    };

    const geo = { p0: { x: 0, y: 0 }, p1: { x: 0, y: 0 }, p2: { x: 0, y: 0 }, p3: { x: 0, y: 0 }, w: 120 };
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
        // Skier path, in section coordinates.
        const rr = el.getBoundingClientRect();
        const c = mbaCard.getBoundingClientRect();
        const s = sea.getBoundingClientRect();
        const w = Math.round(c.width * 0.46);
        geo.w = w;
        skier.style.width = `${w}px`;
        const h = w * (337 / 1002);
        // Ski line sits at 76% of the sprite; place it on the water, a little right of the card centre.
        geo.p0 = { x: c.left - rr.left + c.width * 0.42 - w * 0.5, y: c.top - rr.top + c.height * 0.56 - h * 0.76 };
        geo.p1 = { x: Math.min(c.right - rr.left + w * 0.1, rr.width - w * 0.9), y: s.top - rr.top + s.height * 0.42 - h * 0.76 };
        geo.p2 = { x: rr.width * (mobile ? 0.3 : 0.42) - w * 0.5, y: s.top - rr.top + s.height * 0.58 - h * 0.76 };
        geo.p3 = { x: rr.width * (mobile ? 0.06 : 0.18) - w * 0.5, y: rr.height + (mobile ? 70 : 110) - h * 0.76 };
      });

    measure();
    const ro = new ResizeObserver(() => { measure(); ScrollTrigger.refresh(); });
    ro.observe(stage);
    ScrollTrigger.addEventListener("refreshInit", measure);
    gsap.set(skier, { x: geo.p0.x, y: geo.p0.y, autoAlpha: 1 });

    const mm = gsap.matchMedia();
    mm.add(MQ.full, () => {
      // Each map rises out of the page: from lying flat to its tilted plane.
      rises.forEach((r) => {
        gsap.fromTo(r, { rotateX: -52, y: 60, autoAlpha: 0 }, { rotateX: 0, y: 0, autoAlpha: 1, duration: 1.2, ease: EASE.reveal, scrollTrigger: { trigger: r, start: "top 88%", toggleActions: "play none none reverse" } });
      });
      const mbaRise = el.querySelector('[data-cm-block="mombasa"] [data-cm-rise]')!;
      gsap.fromTo(skier, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, delay: 0.75, scrollTrigger: { trigger: mbaRise, start: "top 88%", toggleActions: "play none none reverse" } });

      // The route draws in as you scroll through the stage.
      gsap.fromTo("[data-cm-route-reveal]", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: stage, start: "top 65%", end: "bottom 75%", scrub: 0.6 } });

      // Clawd skis out of Mombasa, onto the ocean, and sinks into the next section.
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: mbaCard, start: "center 52%", endTrigger: el, end: "bottom 22%", scrub: 0.9, invalidateOnRefresh: true } });
      tl.fromTo(skier, { x: () => geo.p0.x, y: () => geo.p0.y }, { x: () => geo.p1.x, duration: 0.3, ease: "power1.inOut" }, 0)
        .fromTo(skier, { y: () => geo.p0.y }, { keyframes: { y: [() => geo.p0.y, () => geo.p0.y - 70, () => geo.p1.y], easeEach: "sine.inOut" }, duration: 0.3 }, 0)
        .fromTo(body, { rotate: 0 }, { keyframes: { rotate: [0, -14, 10, 0] }, duration: 0.32 }, 0)
        // Carve: turn to face back across the water.
        .to(body, { scaleX: -1, duration: 0.07, ease: "power2.inOut" }, 0.3)
        .to(skier, { x: () => geo.p2.x, y: () => geo.p2.y, duration: 0.35, ease: "sine.inOut" }, 0.33)
        // Sinking as it keeps skiing.
        .to(skier, { x: () => geo.p3.x, y: () => geo.p3.y, duration: 0.32, ease: "sine.in" }, 0.68)
        .fromTo(skier, { clipPath: "inset(-80% -80% -80% -80%)" }, { clipPath: "inset(-80% -80% 24% -80%)", duration: 0.04 }, 0.7)
        .fromTo(body, { yPercent: 0 }, { yPercent: 78, duration: 0.3, ease: "power1.in" }, 0.7)
        .fromTo("[data-cm-ripple]", { scale: 0.2, autoAlpha: 0 }, { scale: 1.4, autoAlpha: 1, duration: 0.18, stagger: 0.06 }, 0.82)
        .to(skier, { autoAlpha: 0, duration: 0.05 }, 0.98);
    });

    return () => {
      ro.disconnect();
      ScrollTrigger.removeEventListener("refreshInit", measure);
      mm.revert();
    };
  }, []);

  return (
    <section ref={root} id="counties" aria-labelledby="counties-title" className="cm-root relative z-20 pb-0 pt-14 sm:pt-20">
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

      {/* The Indian Ocean band the skiing Clawd lands on. */}
      <div data-cm-sea aria-hidden="true" className="cm-sea relative mt-10 h-[200px] overflow-hidden sm:h-[220px]">
        <svg className="cm-waves absolute inset-0 h-full w-[200%]" viewBox="0 0 2880 220" preserveAspectRatio="none">
          {Array.from({ length: 9 }, (_, i) => {
            const y = 26 + i * 22;
            const a = 3 + i * 0.5;
            let d = `M0 ${y}`;
            for (let x = 0; x <= 2880; x += 60) d += ` Q${x + 30} ${y + ((x / 60) % 2 ? -a : a)} ${x + 60} ${y}`;
            return <path key={i} d={d} fill="none" stroke="var(--cm-wave)" strokeWidth={1.1} opacity={0.35 + i * 0.07} />;
          })}
        </svg>
        <p className="absolute bottom-4 right-5 text-[11px] font-medium uppercase tracking-[0.2em] text-ink-faint sm:right-8">Indian Ocean, off Mombasa</p>
      </div>

      {/* The skiing Clawd: starts on the Mombasa card, then skis out on scroll. */}
      <div data-cm-skier aria-hidden="true" className="cm-skier pointer-events-none invisible absolute left-0 top-0 z-30 will-change-transform">
        <div data-cm-skier-body className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/scenes/mombasa-skier.webp" alt="" width={1002} height={337} className="cm-bob block h-auto w-full" />
        </div>
        {[0, 1, 2].map((i) => (
          <span key={i} data-cm-ripple className="absolute left-[46%] top-[76%] h-[22%] w-[60%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-[var(--cm-wave)] opacity-0" />
        ))}
      </div>
    </section>
  );
}
