import { useId } from "react";
import { wavePath } from "@/lib/home/wave";

/** Paint the next surface over a photo, or turn it upside down at the top. */
export function WaveEdge({ className = "", phase = 0.05 }: { className?: string; phase?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 -bottom-px h-8 w-full lg:h-14 ${className}`}>
      <path d={wavePath(100, 4, phase, 6) + "V12H0Z"} fill="currentColor" />
    </svg>
  );
}

export function WaveLines({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-0 size-full ${className}`}>
      <defs><path id={id} d={wavePath(400, 38, 0.04, 0)} /></defs>
      <g stroke="currentColor" fill="none" strokeWidth="0.65">
        {Array.from({ length: 20 }, (_, i) => <use key={i} href={"#" + id} y={i * 10 + 7} />)}
      </g>
    </svg>
  );
}

/** The folds that travel along the hero cloth: turns across the width and
 * down the height, seconds per turn, start in turns, and share of the lift.
 * The shares add up to one, so the sum never leaves -1 to 1. */
export const CLOTH_FOLDS = [
  { across: 1.2, down: 0.45, period: 10, start: 0.1, share: 0.5 },
  { across: 2.7, down: 0.8, period: 7.3, start: 0.45, share: 0.33 },
  { across: 4.6, down: -0.5, period: 5.9, start: 0.8, share: 0.17 },
] as const;

/** How far a point may move, as pin + near * u + far * u * u: nothing at the
 * pinned left edge, all of the lift at the right. */
export const CLOTH_REACH = { pin: 0, near: 0.55, far: 0.45 } as const;
export const clothReach = (u: number) => CLOTH_REACH.pin + u * (CLOTH_REACH.near + CLOTH_REACH.far * u);

/** Height of the cloth at (u, v) of its width and height, from -1 to 1. */
export function clothHeight(u: number, v: number, seconds: number): number {
  return clothReach(u) * CLOTH_FOLDS.reduce((sum, fold) => sum + fold.share *
    Math.sin(2 * Math.PI * (fold.across * u + fold.down * v - seconds / fold.period + fold.start)), 0);
}
