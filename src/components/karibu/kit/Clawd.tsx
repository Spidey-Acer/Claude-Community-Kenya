/**
 * Clawd: the Claude Code mascot, a small pixel-art picture that sits beside a
 * line of words (for example above an empty state). It is decoration only:
 * the words next to it carry the meaning, so it is hidden from screen readers
 * and has empty alt text. The colour lives in `public/brand/clawd.svg`, never
 * in this file. The SVG is plain shapes, so it is served as-is (`unoptimized`).
 */

import { SiteImage } from "@/components/karibu/kit/SiteImage";

/** Display width in px per size; the SVG is 18 by 10, so height is width / 1.8. */
const CLAWD_SIZE = {
  sm: { width: 48, height: 27 },
  md: { width: 72, height: 40 },
} as const;

export type ClawdSize = keyof typeof CLAWD_SIZE;

interface ClawdProps {
  size?: ClawdSize;
  className?: string;
}

export function Clawd({ size = "md", className }: ClawdProps) {
  const { width, height } = CLAWD_SIZE[size];
  return (
    <SiteImage
      fallback={false}
      src="/brand/clawd.svg"
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      unoptimized
      className={className}
    />
  );
}
