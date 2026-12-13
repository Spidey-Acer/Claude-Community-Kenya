"use client";

/**
 * Home hero, rebuilt from scratch after the FIFA World Cup 26 New York New Jersey hero
 * (study notes: notes/fifa-hero-study.md; no code, assets or paths reused).
 *
 * The mark: a Clawd silhouette, a heavy "KE" (Unbounded Black) and "NBO KSM MBA" (Anton) spanning
 * the same width below. One looping Nairobi video plays through every shape: a CSS clip-path that
 * points at an objectBoundingBox SVG clipPath, so the cut-out follows the box at any size.
 *
 * Scroll, as on the reference:
 * 1. One screen of scroll shrinks the mark (power1.out, tied to the scroll position) and flies it
 *    into the navbar logo, then hands over to it (the navbar logo stays hidden until the mark lands).
 * 2. A short spacer, then the county maps scroll up. (The pinned Nairobi, Mombasa and Kisumu photo
 *    panels were removed in round 7 at Chrisben's request.)
 * Reduced motion: no fixed mark and no shrink; the poster shows still.
 */
import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { motion, MQ } from "@/redesign/lib/motion";
import { heroVideo } from "@/redesign/data/media";
import { CLAWD_BODY } from "@/redesign/ui/Clawd";
import { KE_MARK, type KeMarkLayout } from "./keMarkGeometry";
import { cityChapters } from "@/redesign/data/cities";
import { KE_NAV_ROW } from "@/redesign/layout/Logo";
import { getLenis } from "./SummitMotion";

/**
 * Round 7: the NBO, KSM and MBA codes link to the city chapter pages. Each link is a transparent box over
 * its code (mark units, measured from the code glyph outlines), so the video mask stays as it is.
 * [left, right] per code, plus the shared top and bottom of the code line.
 */
const CODE_BOXES: Record<KeMarkLayout, { y: [number, number]; x: Record<"NBO" | "KSM" | "MBA", [number, number]> }> = {
  wide: { y: [110, 171.86], x: { NBO: [0, 100.58], KSM: [124.13, 239.55], MBA: [263.58, 382.8] } },
  tall: { y: [253.75, 287.81], x: { NBO: [0, 55.39], KSM: [68.35, 131.92], MBA: [145.15, 210.8] } },
};

function CodeLinks({ id }: { id: KeMarkLayout }) {
  const g = KE_MARK[id];
  const b = CODE_BOXES[id];
  const pad = 4; // mark units of extra hit area round each code
  return (
    <>
      {cityChapters.map((c) => {
        const [x0, x1] = b.x[c.code];
        const style = {
          left: `${((x0 - pad) / g.width) * 100}%`,
          width: `${((x1 - x0 + pad * 2) / g.width) * 100}%`,
          top: `${((b.y[0] - pad) / g.height) * 100}%`,
          height: `${((b.y[1] - b.y[0] + pad * 2) / g.height) * 100}%`,
        };
        return (
          <span key={c.code} data-ke-glow={c.code} aria-hidden="true" className="ke-glow pointer-events-none absolute" style={style} />
        );
      })}
    </>
  );
}

function CodeAnchors({ id }: { id: KeMarkLayout }) {
  const g = KE_MARK[id];
  const b = CODE_BOXES[id];
  const pad = 4;
  return (
    <>
      {cityChapters.map((c) => {
        const [x0, x1] = b.x[c.code];
        return (
          <Link
            key={c.code}
            href={`/cities/${c.slug}`}
            aria-label={`${c.city} chapter`}
            title={`${c.city} chapter`}
            data-ke-code={c.code}
            className="ke-code pointer-events-auto absolute cursor-pointer rounded-md outline-none focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-clay"
            style={{
              left: `${((x0 - pad) / g.width) * 100}%`,
              width: `${((x1 - x0 + pad * 2) / g.width) * 100}%`,
              top: `${((b.y[0] - pad) / g.height) * 100}%`,
              height: `${((b.y[1] - b.y[0] + pad * 2) / g.height) * 100}%`,
            }}
          >
            <span aria-hidden="true" className="ke-code-bar absolute inset-x-[6%] -bottom-[10%] h-[6%] min-h-[3px] origin-left rounded-full bg-clay" />
          </Link>
        );
      })}
    </>
  );
}

/** Wide layout from 640px up; phones get the stacked mark, as on the reference. */
const LAYOUTS: { id: KeMarkLayout; mq: string; cls: string; width: string }[] = [
  { id: "wide", mq: "(min-width: 640px)", cls: "hidden sm:block", width: "min(94vw, calc((100svh - 220px) * R))" },
  { id: "tall", mq: "(max-width: 639.98px)", cls: "sm:hidden", width: "min(86vw, calc((100svh - 230px) * R))" },
];

function ClipShape({ id }: { id: KeMarkLayout }) {
  const g = KE_MARK[id];
  return (
    <clipPath id={`ke-mark-${id}`} clipPathUnits="objectBoundingBox" transform={`scale(${1 / g.width} ${1 / g.height})`}>
      <path clipRule="evenodd" transform={g.clawd} d={CLAWD_BODY} />
      <path d={g.ke} />
      <path d={g.codes} />
    </clipPath>
  );
}

function HeroVideo() {
  return (
    <video
      className="absolute inset-0 h-full w-full object-cover object-[50%_30%] brightness-[1.1] saturate-[1.15]"
      poster={heroVideo.poster}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
    >
      <source src={heroVideo.webm} type="video/webm" />
      <source src={heroVideo.mp4} type="video/mp4" />
    </video>
  );
}

export function KeHero() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const layer = el.querySelector<HTMLElement>("[data-ke-layer]");
    if (!layer) return;
    const { gsap, ScrollTrigger } = motion();
    const mm = gsap.matchMedia();

    LAYOUTS.forEach(({ id, mq }) => {
      mm.add(`${MQ.full} and ${mq}`, () => {
        const mark = el.querySelector<HTMLElement>(`[data-ke-mark="${id}"]`);
        if (!mark) return;
        const wide = id === "wide";
        // Only the visible layout's video plays.
        const video = mark.querySelector("video");
        const play = () => video?.play().catch(() => undefined);
        play();

        // Start box: where CSS lays the mark out (offsets ignore our transforms).
        // End box: the navbar logo once the header has stuck to the top of the screen.
        const geo = () => {
          const lr = layer.getBoundingClientRect();
          const left = lr.left + mark.offsetLeft;
          const top = lr.top + mark.offsetTop;
          const logo = document.querySelector<HTMLElement>("[data-site-logo-mark]");
          const head = document.querySelector<HTMLElement>("[data-site-header]");
          if (!logo || !head || !mark.offsetHeight) return { x: 0, y: -top, s: 0.1 };
          const g = logo.getBoundingClientRect();
          const h = head.getBoundingClientRect();
          // Wide layout: the mark's Claude and KE row lands exactly on the navbar mark (same geometry).
          // Tall layout (phones): the stacked mark shrinks to the bar height at the logo slot and crossfades.
          const rowH = wide ? mark.offsetHeight * (KE_NAV_ROW / KE_MARK.wide.height) : mark.offsetHeight;
          return { x: g.left - left, y: g.top - h.top - top, s: g.height / rowH };
        };

        // The start state, written out so the top of the page always shows the mark exactly where CSS put it.
        const HOME = { x: 0, y: 0, scale: 1, transformOrigin: "0 0" };
        const logo = document.querySelector<HTMLElement>("[data-site-logo]");
        const codes = mark.querySelectorAll("[data-ke-code]");

        const tl = gsap.timeline({ defaults: { ease: "none" }, paused: true });
        tl.fromTo(
          mark,
          { ...HOME },
          { x: () => geo().x, y: () => geo().y, scale: () => geo().s, ease: "power1.out", duration: 1, immediateRender: false },
          0,
        )
          // The NBO KSM MBA line fades out on the way up, so only the Claude and KE row docks in the bar.
          .fromTo(mark, { "--codes": 1 }, { "--codes": 0, duration: 0.35, immediateRender: false }, wide ? 0.4 : 0.3)
          .fromTo(codes, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.2, immediateRender: false }, wide ? 0.4 : 0.3)
          // Wide: the row lands on the navbar mark, then a short in-place crossfade. Tall (phones): the stacked
          // mark is a different shape, so it fades out before it gets small and the bar mark fades in over it.
          .fromTo(mark, { autoAlpha: 1 }, { autoAlpha: 0, duration: wide ? 0.12 : 0.18, immediateRender: false }, wide ? 0.88 : 0.62);
        // As on the reference, the big mark is the logo: the navbar logo stays hidden until it lands.
        if (logo) tl.fromTo(logo, { autoAlpha: 0 }, { autoAlpha: 1, duration: wide ? 0.12 : 0.2, immediateRender: false }, wide ? 0.88 : 0.7);

        // Back at the top (any route there: slow scroll, a fast fling, Home, Lenis, a resize), put every
        // piece back on its start values explicitly instead of trusting the last scrubbed frame.
        const scrollY = () => getLenis()?.scroll ?? window.scrollY;
        // The navbar logo is written straight to its style, not with gsap.set: a set made inside a refresh can be
        // recorded by another section's GSAP context, and reverting that context later would hide the logo again
        // on the next page. The cleanup below clears it by hand.
        const toTop = () => {
          tl.progress(0, true);
          gsap.set(mark, { ...HOME, autoAlpha: 1, "--codes": 1 });
          gsap.set(codes, { autoAlpha: 1 });
          if (logo) {
            logo.style.visibility = "hidden";
            logo.style.opacity = "0";
          }
        };
        const st = ScrollTrigger.create({
          animation: tl,
          start: 0,
          end: () => window.innerHeight,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (self.progress <= 0.0015 || scrollY() <= 1) toTop();
          },
          onRefresh: (self) => {
            if (self.progress <= 0.0015 || scrollY() <= 1) toTop();
          },
          onLeave: () => video?.pause(),
          onEnterBack: play,
        });
        toTop();
        tl.progress(st.progress);

        // A scroll that settles a pixel or so short of the top snaps the rest of the way.
        const settle = () => {
          const y = window.scrollY;
          if (y > 0 && y <= 2) {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true });
            else window.scrollTo(0, 0);
          }
          if (window.scrollY <= 1) toTop();
        };
        window.addEventListener("scrollend", settle);
        ScrollTrigger.addEventListener("scrollEnd", settle);

        // Measure again once the video's size is known and after the web fonts settle.
        const refresh = () => ScrollTrigger.refresh();
        video?.addEventListener("loadedmetadata", refresh, { once: true });
        document.fonts?.ready.then(refresh);

        return () => {
          window.removeEventListener("scrollend", settle);
          ScrollTrigger.removeEventListener("scrollEnd", settle);
          video?.removeEventListener("loadedmetadata", refresh);
          st.kill();
        };
      });
    });

    mm.add(MQ.reduced, () => {
      el.querySelectorAll("video").forEach((v) => v.pause());
    });

    return () => {
      mm.revert();
      // Sets made from scroll callbacks are not part of the context, so clear them by hand. The navbar logo
      // above all: Next keeps this page in the DOM, hidden, after you navigate, and the logo must show there.
      const { gsap: g } = motion();
      g.set(el.querySelectorAll("[data-ke-mark]"), { clearProps: "transform,transformOrigin,opacity,visibility,--codes" });
      g.set(el.querySelectorAll("[data-ke-code]"), { clearProps: "opacity,visibility" });
      const logo = document.querySelector<HTMLElement>("[data-site-logo]");
      if (logo) {
        logo.style.removeProperty("opacity");
        logo.style.removeProperty("visibility");
      }
    };
  }, []);

  return (
    <section ref={root} data-ke-hero data-ticket-hide aria-labelledby="ke-hero-title" className="relative bg-paper">
      <h1 id="ke-hero-title" className="sr-only">Claude Community Kenya: Claude builders in Nairobi, Kisumu and Mombasa</h1>

      {/* The clip shapes, in mark units, scaled into the 0 to 1 box of whatever they clip. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          {LAYOUTS.map((l) => (
            <ClipShape key={l.id} id={l.id} />
          ))}
        </defs>
      </svg>

      {/* One screen under the header holds the big mark, as on the reference. */}
      <div className="relative h-[calc(100svh-110px)] motion-reduce:h-auto">
        <div
          data-ke-layer
          className="pointer-events-none fixed inset-x-0 bottom-0 top-[110px] z-[60] flex items-center justify-center motion-reduce:relative motion-reduce:inset-auto motion-reduce:z-auto motion-reduce:py-16"
        >
          {LAYOUTS.map((l) => {
            const g = KE_MARK[l.id];
            return (
              <div
                key={l.id}
                data-ke-mark={l.id}
                className={`ke-mark ke-mark-${l.id} relative will-change-transform ${l.cls}`}
                style={{ aspectRatio: `${g.width} / ${g.height}`, width: l.width.replace("R", (g.width / g.height).toFixed(4)) }}
              >
                <div aria-hidden="true" className="absolute inset-0 bg-ink" style={{ clipPath: `url(#ke-mark-${l.id})`, WebkitClipPath: `url(#ke-mark-${l.id})` }}>
                  <HeroVideo />
                  {/* Lifts the darker city floor a little on the dark theme, so the codes stay readable. */}
                  <div className="absolute inset-0 hidden bg-gradient-to-b from-transparent via-transparent to-[#f0c9a8]/55 mix-blend-screen dark:block" />
                  {/* Hover and focus brighten the code under the pointer, inside the mask. */}
                  <CodeLinks id={l.id} />
                </div>
                <nav aria-label="City chapters">
                  <CodeAnchors id={l.id} />
                </nav>
              </div>
            );
          })}
        </div>
      </div>

      {/* A short spacer so the mark finishes flying into the navbar before the county maps arrive. */}
      <div aria-hidden="true" className="h-[8svh] motion-reduce:hidden" />
    </section>
  );
}
