"use client";

/**
 * PortraitHero: the home hero, after the "Meet Your Legend" cover (study
 * only; no code, assets or fonts reused). A full-height dark band. On the
 * right, three columns of portrait cards, every card the same size, cut from
 * the real community photos; the columns drift endlessly, the middle one the
 * other way, like a slow paternoster. A clay wash sits over each photo and
 * the band's own colour rises over the bottom of the columns so the words
 * stay readable. At the bottom left: a stacked three-line headline, a short
 * clay line, the body copy and the buttons.
 *
 * Phones: the cards become one horizontal snap-scroll row (no auto drift),
 * and the words follow underneath.
 *
 * Motion is Framer Motion only: one animation frame loop writes a transform
 * per column. Moving content that runs past five seconds needs a way to stop
 * it (WCAG 2.2.2), so a Pause / Play button sits under the cards. Under
 * prefers-reduced-motion the columns start still and the button offers Play.
 * The headline uses the degrade-safe data-hero-rise entrance from globals.css.
 *
 * Every card is decorative on its own (alt=""); each column group is one
 * labelled image. The photos arrive through loadPublicPhotos(), so a photo an
 * admin has hidden never reaches this component, and the removal link sits
 * beside the Pause button on every render.
 */

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { Button, WRAP } from "@/components/karibu/kit";

/** Columns on wide screens; each holds an equal share of the photos. */
const COLUMNS = 3;
/** Cards in the phone row. */
const PHONE_CARDS = 12;
/** Drift speed per column as a share of the column's half-height per second; the middle column runs the other way. */
const SPEEDS = [0.018, -0.013, 0.022] as const;
/** Where each column starts in its loop, so neighbouring cards never line up. */
const STARTS = [0.12, 0.47, 0.28] as const;
/** The first card of each column loads eagerly: one of them is the page's largest paint. */
const PRELOAD_ROWS = 1;

const SIZES = "(min-width: 1024px) 19vw, (min-width: 768px) 40vw, 66vw";

const CARD =
  "relative aspect-[2/3] w-full overflow-hidden rounded-[14px] bg-on-panel-dark/10 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.8)]";
/** The clay wash over every photo, blended so the picture still reads. */
const WASH =
  "pointer-events-none absolute inset-0 bg-gradient-to-t from-clay/35 to-clay-dark/25 mix-blend-hard-light";

type Motion = "auto" | "playing" | "paused";

/** Splits the photos into COLUMNS lists, dealing round-robin so each column mixes events. */
export function heroColumns(photos: readonly string[], columns = COLUMNS): string[][] {
  const out: string[][] = Array.from({ length: columns }, () => []);
  photos.forEach((src, i) => out[i % columns].push(src));
  return out.filter((column) => column.length > 0);
}

function Card({ src, preload }: { src: string; preload: boolean }) {
  return (
    <div className={CARD}>
      <Image src={src} alt="" fill sizes={SIZES} preload={preload} className="object-cover" />
      <div aria-hidden="true" className={WASH} />
    </div>
  );
}

interface ColumnProps {
  photos: string[];
  speed: number;
  start: number;
  playing: boolean;
}

/** One drifting column: the cards twice over, moved by at most half its height so the loop has no seam. */
function Column({ photos, speed, start, playing }: ColumnProps) {
  const offset = useRef(start);
  const y = useMotionValue(`${-start * 50}%`);

  // A new callback on every render; the hook re-subscribes, so `playing` is always current.
  useAnimationFrame((_, delta) => {
    if (!playing) return;
    let next = offset.current + (speed * delta) / 1000;
    next = ((next % 1) + 1) % 1;
    offset.current = next;
    y.set(`${-next * 50}%`);
  });

  return (
    <div className="h-full overflow-hidden">
      <motion.div style={{ y }} className="flex flex-col gap-3 will-change-transform">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex flex-col gap-3" aria-hidden={copy === 1 ? true : undefined}>
            {photos.map((src, row) => (
              <Card key={`${copy}-${row}`} src={src} preload={copy === 0 && row < PRELOAD_ROWS} />
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

interface PortraitHeroProps {
  /** Image paths, all cleared for public use. Empty renders the words alone. */
  photos: readonly string[];
}

const LABEL = "Photos from Claude Community Kenya meetups, workshops and build days";

function Controls({ playing, onToggle, children }: { playing: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex min-h-11 items-center gap-2 rounded-full font-inter text-small font-semibold text-on-panel-dark transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light focus-visible:ring-offset-2 focus-visible:ring-offset-panel-dark"
      >
        {playing ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
        {playing ? "Pause" : "Play"}
        <span className="sr-only"> photos</span>
      </button>
      {children}
    </div>
  );
}

function RemovalLink() {
  return (
    <Link
      href="/photos/remove"
      className="inline-flex min-h-11 items-center font-inter text-small text-on-panel-dark-muted underline decoration-on-panel-dark-muted/50 underline-offset-4 transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light"
    >
      Want a photo of you removed?
    </Link>
  );
}

export function PortraitHero({ photos }: PortraitHeroProps) {
  const [motionState, setMotionState] = useState<Motion>("auto");
  const reduced = useReducedMotion() ?? false;
  const playing = motionState === "playing" || (motionState === "auto" && !reduced);
  const toggle = () => setMotionState(playing ? "paused" : "playing");
  const columns = heroColumns(photos);
  const hasPhotos = columns.length > 0;

  return (
    <section
      aria-labelledby="home-hero-heading"
      className="relative isolate overflow-hidden bg-panel-dark text-on-panel-dark lg:h-[calc(100svh-68px)] lg:max-h-[960px] lg:min-h-[640px]"
    >
      {/* The clay glow behind everything, as their orange one. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-48 -z-10 h-[620px] w-[900px] rounded-full bg-clay/25 blur-3xl"
      />

      {/* Wide screens: three drifting columns on the right. */}
      {hasPhotos && (
        <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block" role="img" aria-label={LABEL}>
          <div className="grid h-full grid-cols-3 gap-3 px-3">
            {columns.map((column, i) => (
              <Column key={i} photos={column} speed={SPEEDS[i % SPEEDS.length]} start={STARTS[i % STARTS.length]} playing={playing} />
            ))}
          </div>
          {/* The band's own colour rises over the bottom of the columns, so the words below stay readable. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-panel-dark to-transparent" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-panel-dark to-transparent" />
        </div>
      )}

      {/* Phones: one snap-scroll row of the same cards, words underneath. */}
      {hasPhotos && (
        <div className="pt-5 lg:hidden">
          <div
            role="img"
            aria-label={LABEL}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:px-10 [&::-webkit-scrollbar]:hidden"
          >
            {photos.slice(0, PHONE_CARDS).map((src, i) => (
              <div key={src} className="w-2/3 shrink-0 snap-center md:w-2/5">
                <Card src={src} preload={i < 2} />
              </div>
            ))}
          </div>
          <div className="px-5 md:px-10">
            <RemovalLink />
          </div>
        </div>
      )}

      {/* The words: bottom left on wide screens. */}
      <div className={`${WRAP} relative z-10 pb-12 pt-10 lg:absolute lg:inset-x-0 lg:bottom-0 lg:pb-14 lg:pt-0`}>
        <div data-hero-rise="" className="lg:grid lg:grid-cols-12 lg:items-end lg:gap-x-6">
          <h1
            id="home-hero-heading"
            className="col-span-full font-display font-semibold uppercase leading-[0.95] tracking-[-0.02em] text-on-panel-dark"
          >
            <span className="block text-title sm:text-title-sm lg:text-[clamp(28px,2.6vw,40px)]">Learn Claude</span>
            <span className="block text-display sm:text-display-lg lg:text-[clamp(64px,8.4vw,128px)]">with people</span>
            <span className="block text-display sm:text-display-lg lg:text-[clamp(64px,8.4vw,128px)]">near you.</span>
          </h1>
          <p className="mt-5 font-inter text-subtitle font-semibold text-clay-light lg:col-span-4 lg:mt-6">
            Free, independent and run by volunteers.
          </p>
          <p className="mt-3 max-w-[48ch] font-inter text-body text-on-panel-dark-muted lg:col-span-5 lg:mt-6">
            Meetups, workshops and a WhatsApp room that answers questions. Beginners are welcome.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:col-span-full lg:mt-7">
            <Button href="/join" className="w-full sm:w-auto">
              Join on WhatsApp
            </Button>
            <Button variant="onDark" href="/events" className="w-full sm:w-auto">
              See events
            </Button>
          </div>
          {hasPhotos && (
            <div className="mt-4 hidden lg:col-span-7 lg:block">
              <Controls playing={playing} onToggle={toggle}>
                <RemovalLink />
              </Controls>
            </div>
          )}
          <p aria-hidden="true" className="hidden items-center justify-end gap-2 font-inter text-caption font-medium uppercase tracking-[0.18em] text-on-panel-dark-muted lg:col-span-5 lg:col-start-8 lg:flex">
            Scroll
            <span className="inline-block animate-bounce motion-reduce:animate-none">↓</span>
          </p>
        </div>
      </div>
    </section>
  );
}
