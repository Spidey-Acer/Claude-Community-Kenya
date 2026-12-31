"use client";

import { useEffect, useRef } from "react";
import { BURST_SECONDS } from "@/lib/new-year/burst";
import { buildScene, paintBurst, paintCloth, type Scene } from "@/lib/new-year/paint";
import styles from "./NewYear.module.css";

/** A 4K projector gains nothing past this, and a slow laptop loses frames. */
const MOST_PIXELS = 1920 * 1200;
/** Half the frames while it only hangs there: it may hang for eight hours on battery. */
const CALM_FRAME_MS = 32;
const SLOW_FRAME_MS = 34;
const SAMPLE_FRAMES = 45;
/** The instant a still picture of the burst is taken, for visitors who asked for less motion. */
const STILL_AT = 5.4;

/** A calm evening until the last ten seconds, then the wind gets up. */
function windAt(secondsLeft: number): number {
  return secondsLeft > 10 ? 1 : 1 + (11 - secondsLeft) * 0.16;
}

/**
 * Runs one canvas from the hanging cloth through every burst. The scene is kept
 * for the whole visit: printing it again at midnight would miss the moment.
 */
function hang(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, still: boolean) {
  let scene: Scene | null = null;
  let request = 0;
  let last = 0;
  let time = 0;
  let wind = 1;
  let windTo = 1;
  /** Null while the cloth hangs. */
  let burst: { tears: boolean; since: number } | null = null;
  let detail = 1;
  let gaps: number[] = [];

  function build() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const dense = Math.min(window.devicePixelRatio || 1, 2);
    const ratio = Math.min(dense, Math.sqrt(MOST_PIXELS / (clientWidth * clientHeight))) * detail;
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    const pieces = Math.round(Math.min(1000, Math.max(420, (clientWidth * clientHeight) / 1700)) * detail);
    // The strip along the foot of the page, which the cloth hangs clear of.
    const foot = parseFloat(getComputedStyle(canvas).getPropertyValue("--bar")) || 0;
    try {
      scene = buildScene(canvas.width, canvas.height, pieces, foot * ratio);
    } catch (error) {
      // The words need no picture. The clock and the greeting carry on without one.
      scene = null;
      console.info("New Year cloth off:", error);
    }
    paint();
  }

  function paint() {
    if (!scene) return;
    if (!burst) paintCloth(ctx, scene, time, still ? 0.6 : wind);
    else paintBurst(ctx, scene, still ? STILL_AT : burst.since, burst.tears && !still);
  }

  /** Draws at a lower resolution, twice at most, when this machine cannot keep up. */
  function watchSpeed(gap: number) {
    if (detail < 0.5 || gap > 500) return;
    gaps.push(gap);
    if (gaps.length < SAMPLE_FRAMES) return;
    const median = [...gaps].sort((a, b) => a - b)[SAMPLE_FRAMES >> 1];
    gaps = [];
    if (median <= SLOW_FRAME_MS * (burst ? 1 : 1.5)) return;
    detail *= 0.68;
    build();
  }

  function step(now: number) {
    request = requestAnimationFrame(step);
    const gap = last ? now - last : 0;
    if (last && !burst && windTo <= 1 && gap < CALM_FRAME_MS - 4) return;
    last = now;
    if (gap) watchSpeed(gap);
    // A long gap is a hidden tab, not a gust. The burst waits for whoever left.
    const seconds = Math.min(gap, 60) / 1000;
    wind += (windTo - wind) * (1 - Math.exp(-seconds * 2));
    time += seconds * (0.7 + wind * 0.3);
    if (burst) burst.since += seconds;
    paint();
    if (burst && burst.since > BURST_SECONDS) stop();
  }

  function run() {
    if (still || request) return;
    last = 0;
    request = requestAnimationFrame(step);
  }

  function stop() {
    cancelAnimationFrame(request);
    request = 0;
  }

  build();
  run();

  const sizes = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    // A phone's address bar sliding away is a small stretch, not a new screen.
    const stretch = scene ? clientWidth / clientHeight / (scene.width / scene.height) : 0;
    if (Math.abs(stretch - 1) > 0.12 || (scene && canvas.width < clientWidth * detail * 0.7)) build();
  });
  sizes.observe(canvas);
  // A phone may drop a canvas's memory in the background, the printed cloth with it.
  canvas.addEventListener("contextrestored", build);

  return {
    blow(secondsLeft: number) {
      windTo = windAt(secondsLeft);
    },
    burst(tears: boolean) {
      burst = { tears, since: 0 };
      gaps = [];
      if (still) paint();
      else run();
    },
    end() {
      stop();
      sizes.disconnect();
      canvas.removeEventListener("contextrestored", build);
    },
  };
}

type Props = {
  /** False while the clock runs, true once the year has turned. */
  burst: boolean;
  /** Counts the throws of confetti after the first. A new number throws again. */
  throws: number;
  /** True when this visitor saw the clock, so there is a cloth to tear. */
  sawClock: boolean;
  still: boolean;
  secondsLeft: number;
};

/** Decoration behind and over the words. It holds no content and takes no taps. */
export function NewYearCloth({ burst, throws, sawClock, still, secondsLeft }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cloth = useRef<ReturnType<typeof hang>>(null);

  // In this order, so that a change to `still` hangs a new cloth before the effects below speak to it.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    cloth.current = hang(canvas, ctx, still);
    return () => {
      cloth.current?.end();
      cloth.current = null;
    };
  }, [still]);

  useEffect(() => {
    if (burst) cloth.current?.burst(sawClock && throws === 0);
  }, [burst, throws, sawClock, still]);

  useEffect(() => {
    cloth.current?.blow(secondsLeft);
  }, [secondsLeft, still]);

  return <canvas ref={canvasRef} aria-hidden="true" className={styles.cloth} />;
}
