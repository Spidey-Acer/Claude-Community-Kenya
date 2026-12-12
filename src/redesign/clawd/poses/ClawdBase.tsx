/**
 * Shared pieces for the Clawd pose figures. Clawd is the clawdicons Clawd (MIT, see
 * public/licenses/clawdicons-LICENSE.txt); rights to Clawd sit with Anthropic. The props in each
 * pose are our own pixel drawings on the same grid, so they keep the flat clawdicons look.
 */
import { CLAWD_BODY, CLAWD_EYES } from "@/redesign/ui/Clawd";

export const CLAWD_ORANGE = "#d97757";
export const CLAWD_INK = "#141413";

export interface PoseProps {
  className?: string;
  /** Accessible name. Leave empty to hide the figure from screen readers. */
  title?: string;
}

/** Clawd in his 24 x 15 grid, placed at (x, y) with an optional extra transform. */
export function ClawdBody({ x = 0, y = 0, transform = "" }: { x?: number; y?: number; transform?: string }) {
  return (
    <g transform={`translate(${x} ${y}) ${transform}`}>
      <path fillRule="evenodd" clipRule="evenodd" fill={CLAWD_ORANGE} d={CLAWD_BODY} />
      <path fill={CLAWD_INK} d={CLAWD_EYES} />
    </g>
  );
}

export function PoseSvg({ viewBox, className, title, children }: PoseProps & { viewBox: string; children: React.ReactNode }) {
  return (
    <svg viewBox={viewBox} className={className} role={title ? "img" : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true} shapeRendering="crispEdges">
      {children}
    </svg>
  );
}
