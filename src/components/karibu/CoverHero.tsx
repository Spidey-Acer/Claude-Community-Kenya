"use client";

/**
 * CoverHero: the home cover, after the Meet Your Legend home cover (study
 * only; none of their code, assets or fonts is reused). A full-height,
 * near-black band. On the right, three columns of same-size portrait cards
 * cut from real community photos drift endlessly, the middle one the other
 * way, like a slow paternoster; a clay wash sits over each photo and the
 * band's own colour rises over the bottom of the cards. At the bottom left,
 * on a 24-column grid as on theirs, in the shape of their "Meet / your /
 * legend" and never running under the cards (every giant line is one short
 * word, and the words start at the band's own edge, not the page column):
 *
 *   MEET THE                           (small, wide grotesk)
 *   CLAUDE                             (giant)
 *   CROWD.                             (giant)
 *   short clay line | body copy
 *   buttons                                        Scroll ↓
 *
 * The deck. The photos (hundreds, from the Build Day and Impact Lab albums
 * and the community Drive folder, 12 December 2026) are dealt round-robin
 * into the columns. A column only ever renders SLOTS cards: each time the
 * top card has fully left the frame the list shifts by one and a fresh photo
 * joins at the far end, so over a visit every photo gets its turn while the
 * page holds a handful of images. The shift and the matching jump of the
 * transform land in one synchronous commit (flushSync), so there is no seam.
 *
 * Motion is Framer Motion only: one animation frame loop per column. Moving
 * content that runs past five seconds needs a way to stop it (WCAG 2.2.2),
 * so a Pause / Play button sits under the words. Under prefers-reduced-motion
 * the columns start still and the button offers Play.
 *
 * Hover, as on theirs: while the pointer is over a card its column's time
 * scale eases towards zero and eases back to one on leave, so the column
 * seems to stop without ever snapping. The clay wash lifts off the hovered
 * photo and a small badge names the event it came from, like their role tag.
 * Every photo wears the wash (clay gradient in hard-light blend, a touch
 * desaturated) so the set reads as one colour with the band.
 *
 * Phones: the cards become one horizontal snap-scroll row (no drift) and the
 * words follow underneath, the giant lines wrapping one word per line.
 *
 * The display face is Archivo Expanded 800 (SIL OFL, self-hosted, loaded as
 * --font-hero-face). Each line of the heading rises out of a clipped box
 * (data-hero-line, globals.css): pure CSS, so it shows without JavaScript
 * and holds still under reduced motion.
 *
 * Every card is decorative on its own (alt=""); each column group is one
 * labelled image. The photos arrive through loadPublicPhotos(), so a photo
 * an admin has hidden never reaches this component, and the removal link
 * sits beside the Pause button on every render that shows photos.
 */

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from "framer-motion";
import { ArrowDown, Pause, Play } from "lucide-react";

/** Columns on wide screens; each holds an equal share of the photos. */
const COLUMNS = 3;
/** Cards a column renders at once. Six 2:3 cards stand taller than the tallest band plus one card. */
const SLOTS = 6;
/** Cards in the phone row. */
const PHONE_CARDS = 12;
/** Drift speed per column in cards per second; the middle column runs the other way. */
const SPEEDS = [0.07, -0.05, 0.085] as const;
/** Where each column starts within its first card, so neighbouring cards never line up. */
const STARTS = [0.12, 0.47, 0.28] as const;
/** Cards per column that load eagerly: one of them is the page's largest paint. */
const EAGER_ROWS = 2;
/** How fast a column's time scale eases towards its target (share of the gap closed per second). */
const EASE_RATE = 5;

const SIZES = "(min-width: 1024px) 19vw, (min-width: 768px) 40vw, 66vw";

const CARD =
  "relative aspect-[2/3] w-full overflow-hidden rounded-[14px] bg-on-panel-dark/10 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.8)]";
/** The clay wash over every photo, blended so the picture still reads; it lifts on hover. */
const WASH =
  "pointer-events-none absolute inset-0 bg-gradient-to-t from-clay/55 via-clay/40 to-clay-dark/45 mix-blend-hard-light transition-opacity duration-300 group-hover:opacity-0 motion-reduce:transition-none";

/** The event a cover photo came from, read off its file name (the names come from scripts/karibu/hero-photos.ts). */
export function heroPhotoLabel(src: string): string | null {
  const stem = /([a-z][a-z-]*?)-\d{3}\.webp$/.exec(src)?.[1];
  switch (stem) {
    case "build-day":
      return "Build Day";
    case "impact-lab-health":
      return "Impact Lab: Health";
    case "community":
      return "Community meetup";
    default:
      return null;
  }
}

type MotionState = "auto" | "playing" | "paused";

/** Deals the photos into COLUMNS lists, round-robin, so each column mixes events. */
export function heroColumns(photos: readonly string[], columns = COLUMNS): string[][] {
  const out: string[][] = Array.from({ length: columns }, () => []);
  photos.forEach((src, i) => out[i % columns].push(src));
  return out.filter((column) => column.length > 0);
}

/** The `slots` photos a column shows from `cursor` on, wrapping round the list. */
export function windowOf(list: readonly string[], cursor: number, slots = SLOTS): string[] {
  if (list.length === 0) return [];
  const n = list.length;
  const start = ((cursor % n) + n) % n;
  return Array.from({ length: Math.min(slots, n) }, (_, k) => list[(start + k) % n]);
}

function Card({ src, eager }: { src: string; eager: boolean }) {
  const label = heroPhotoLabel(src);
  return (
    <div className={`group ${CARD}`}>
      <Image
        src={src}
        alt=""
        fill
        sizes={SIZES}
        loading={eager ? "eager" : "lazy"}
        className="object-cover saturate-[.85] transition-[filter] duration-300 group-hover:saturate-100 motion-reduce:transition-none"
      />
      <div aria-hidden="true" className={WASH} />
      {label && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3 inline-flex h-7 items-center bg-panel-dark/80 px-2 font-hero text-[10px] uppercase tracking-[0.08em] text-on-panel-dark opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:transition-none"
        >
          {label}
        </span>
      )}
    </div>
  );
}

interface ColumnProps {
  photos: readonly string[];
  speed: number;
  start: number;
  playing: boolean;
}

/**
 * One drifting column. `offset` is how far (0 to 1) the first card has moved
 * past the top; the transform moves the whole stack by that share of one
 * card. Crossing 1 (or 0, going the other way) shifts the list by one card
 * and resets the offset in the same commit, so the frame looks identical
 * before and after.
 */
function Column({ photos, speed, start, playing }: ColumnProps) {
  const offset = useRef(start);
  /** 1 at full drift, 0 at rest; eases towards `target` every frame. */
  const timeScale = useRef(1);
  const target = useRef(1);
  const [cursor, setCursor] = useState(0);
  const step = 100 / SLOTS;
  const y = useMotionValue(`${-start * step}%`);

  // A new callback on every render; the hook re-subscribes, so `playing` is always current.
  useAnimationFrame((_, delta) => {
    if (!playing) return;
    const seconds = delta / 1000;
    timeScale.current += (target.current - timeScale.current) * Math.min(1, EASE_RATE * seconds);
    if (Math.abs(target.current - timeScale.current) < 0.001) timeScale.current = target.current;
    if (timeScale.current === 0) return;
    let next = offset.current + speed * timeScale.current * seconds;
    if (next >= 1) {
      next -= 1;
      flushSync(() => setCursor((c) => c + 1));
    } else if (next < 0) {
      next += 1;
      flushSync(() => setCursor((c) => c - 1));
    }
    offset.current = next;
    y.set(`${-next * step}%`);
  });

  return (
    <div
      className="h-full overflow-hidden"
      onPointerEnter={() => {
        target.current = 0;
      }}
      onPointerLeave={() => {
        target.current = 1;
      }}
    >
      <motion.div style={{ y }} className="will-change-transform">
        {windowOf(photos, cursor).map((src, row) => (
          <div key={src} className="pb-3">
            <Card src={src} eager={row < EAGER_ROWS} />
          </div>
        ))}
      </motion.div>
    </div>
  );
}

const LABEL = "Photos from Claude Community Kenya meetups, build days and Impact Labs";

function Controls({ playing, onToggle, children }: { playing: boolean; onToggle: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex min-h-11 items-center gap-2 font-hero text-[11px] uppercase tracking-[0.12em] text-on-panel-dark transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light focus-visible:ring-offset-2 focus-visible:ring-offset-panel-dark"
      >
        {playing ? <Pause aria-hidden="true" className="h-3.5 w-3.5" /> : <Play aria-hidden="true" className="h-3.5 w-3.5" />}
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
      className="inline-flex min-h-11 items-center font-body text-small text-on-panel-dark-muted underline decoration-on-panel-dark-muted/50 underline-offset-4 transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light"
    >
      Want a photo of you removed?
    </Link>
  );
}

const SMALL = "block font-hero uppercase leading-[1.1] text-[clamp(34px,9.4vw,60px)] md:text-[clamp(22px,2.9vw,30px)]";
const GIANT =
  "block font-hero uppercase leading-[1.02] tracking-[-0.01em] text-[clamp(34px,9.4vw,60px)] md:whitespace-nowrap md:text-[clamp(56px,6.6vw,104px)]";
const MEDIUM = "block font-hero uppercase leading-[1.02] tracking-[-0.01em] text-[clamp(34px,9.4vw,60px)] md:whitespace-nowrap md:text-[clamp(56px,6.6vw,84px)]";
const SMALLER = "block font-hero uppercase leading-[1.02] tracking-[-0.01em] text-[clamp(34px,9.4vw,34px)] md:whitespace-nowrap md:text-[clamp(30px,4.2vw,60px)]";
const BUTTON =
  "group relative inline-flex min-h-11 items-center gap-2.5 border px-3.5 font-body text-small font-medium uppercase tracking-[0.03em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light focus-visible:ring-offset-2 focus-visible:ring-offset-panel-dark";

/** Their small-button ring: a dot that fills on hover. */
function Dot() {
  return (
    <span aria-hidden="true" className="relative h-2 w-2 shrink-0 overflow-hidden rounded-full border border-current">
      <span className="absolute inset-0 translate-y-full rounded-full bg-current transition-transform duration-300 ease-out group-hover:translate-y-0 motion-reduce:transition-none" />
    </span>
  );
}

interface CoverHeroProps {
  /** Image paths, all cleared for public use. Empty renders the words alone. */
  photos: readonly string[];
}

export function CoverHero({ photos }: CoverHeroProps) {
  const [motionState, setMotionState] = useState<MotionState>("auto");
  const reduced = useReducedMotion() ?? false;
  const playing = motionState === "playing" || (motionState === "auto" && !reduced);
  const toggle = () => setMotionState(playing ? "paused" : "playing");
  const columns = heroColumns(photos);
  const hasPhotos = columns.length > 0;

  return (
    <section
      aria-labelledby="home-hero-heading"
      className="relative isolate overflow-hidden bg-panel-dark text-on-panel-dark lg:h-[calc(100svh-106px)] lg:max-h-[960px] lg:min-h-[600px]"
    >
      {/* The warm glow behind everything, as their orange gradient. */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-56 -z-10 h-[680px] w-[980px] rounded-full bg-clay/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-72 -left-40 -z-10 h-[560px] w-[760px] rounded-full bg-clay-dark/25 blur-3xl" />

      {/* Wide screens: three drifting columns on the right. */}
      {hasPhotos && (
        <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block" role="img" aria-label={LABEL}>
          <div className="grid h-full grid-cols-3 gap-3 px-3">
            {columns.map((column, i) => (
              <Column key={i} photos={column} speed={SPEEDS[i % SPEEDS.length]} start={STARTS[i % STARTS.length]} playing={playing} />
            ))}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-panel-dark to-transparent" />
        </div>
      )}
      {/* The band's own colour rises over the bottom of the cards, as on theirs. */}
      {hasPhotos && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[45%] bg-gradient-to-t from-panel-dark via-panel-dark/70 to-transparent lg:block" />
      )}

      {/* Phones: one snap-scroll row of the same cards, words underneath. */}
      {hasPhotos && (
        <div className="pt-6 lg:hidden">
          <div
            role="img"
            aria-label={LABEL}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:px-10 [&::-webkit-scrollbar]:hidden"
          >
            {photos.slice(0, PHONE_CARDS).map((src, i) => (
              <div key={src} className="w-2/3 shrink-0 snap-center md:w-2/5">
                <Card src={src} eager={i < 2} />
              </div>
            ))}
          </div>
          <div className="px-5 md:px-10">
            <RemovalLink />
          </div>
        </div>
      )}

      {/* The words: bottom left on wide screens, at the band's own edge, inside the left two fifths. */}
      <div className={`relative z-10 w-full px-5 pb-14 pt-10 md:px-10 lg:absolute lg:inset-x-0 lg:bottom-0 lg:grid lg:grid-cols-24 lg:items-start lg:gap-x-4 lg:pb-7 lg:pt-0 ${hasPhotos ? "" : "md:pt-36 lg:pt-0"}`}>
        <h1 id="home-hero-heading" className="lg:col-span-full">
          <span className="block overflow-hidden pb-[0.06em]">
            <span data-hero-line="" className={`${SMALL} [--i:0]`}>Meet</span>
          </span>
          <span className="block overflow-hidden pb-[0.06em] lg:-mt-[0.1em]">
            <span data-hero-line="" className={`${GIANT} [--i:2]`}>Kenya&rsquo;s</span>
          </span>
          <span className="block overflow-hidden pb-[0.06em] lg:-mt-[0.1em]">
            <span data-hero-line="" className={`${MEDIUM} [--i:1]`}>Claude</span>
          </span>
          <span className="block overflow-hidden pb-[0.06em] lg:-mt-[0.1em]">
            <span data-hero-line="" className={`${SMALLER} [--i:2]`}>Builders</span>
          </span>
        </h1>

        {/* Their orange one-liner, then the body copy beside it, both inside the left two fifths. */}
        <p data-hero-rise="" className="mt-6 font-hero text-[15px] uppercase leading-[1.25] text-clay-light lg:col-span-4 lg:col-start-1 lg:mt-1 [--i:3]">
          Free, independent and run by volunteers.
        </p>
        <p data-hero-rise="" className="mt-3 max-w-[40ch] font-body text-body text-on-panel-dark lg:col-span-6 lg:col-start-5 lg:mt-1 [--i:3]">
          Meetups, workshops and a WhatsApp room that answers questions. Beginners are welcome.
        </p>
        <div data-hero-rise="" className="mt-6 flex flex-wrap gap-3 lg:col-span-10 lg:col-start-1 lg:mt-5 [--i:4]">
          <Link href="/join" className={`${BUTTON} border-on-panel-dark bg-on-panel-dark text-panel-dark hover:border-clay-light hover:bg-clay-light`}>
            <Dot />
            Join on WhatsApp
          </Link>
          <Link href="/events" className={`${BUTTON} border-on-panel-dark/60 bg-transparent text-on-panel-dark hover:border-on-panel-dark`}>
            <Dot />
            See events
          </Link>
        </div>
        {hasPhotos && (
          <div className="mt-2 hidden lg:col-span-10 lg:col-start-1 lg:block">
            <Controls playing={playing} onToggle={toggle}>
              <RemovalLink />
            </Controls>
          </div>
        )}
        <p
          aria-hidden="true"
          className="hidden items-center gap-2 font-hero text-[11px] uppercase tracking-[0.12em] text-on-panel-dark lg:absolute lg:bottom-9 lg:right-10 lg:flex"
        >
          Scroll
          <ArrowDown className="h-3.5 w-3.5 motion-safe:animate-bounce" />
        </p>
      </div>
    </section>
  );
}
