/**
 * ClaudeThinking: the community's one loading indicator. Clawd (clawdicons, MIT) rides a small
 * skateboard, gliding left and right over 2.8s with a slight lean into each turn, a tiny bob,
 * spinning wheels and a soft terracotta speed trail behind him. The optional label pulses
 * 0.5 to 1 over 1.8s. Reduced motion: Clawd stands still on the board and only the label pulses.
 * The skater sits in a fixed-size box, so buttons never change width. Styles live in globals.css.
 */
import { cn } from "@/redesign/lib/format";
import { CLAWD_BODY, CLAWD_EYES } from "@/redesign/ui/Clawd";

const SIZES = {
  /** About 24px tall: inside buttons and inline status lines. */
  sm: { h: 24, w: 33, travel: 4 },
  /** Page loads and empty panels. */
  lg: { h: 56, w: 77, travel: 10 },
} as const;

/** Clawd on a skateboard, drawn from scratch in a 40 x 29 box. Deck and wheels take currentColor. */
export function SkatingClawd({ size = "sm", className }: { size?: keyof typeof SIZES; className?: string }) {
  const s = SIZES[size];
  return (
    <span
      aria-hidden="true"
      className={cn("cck-skate inline-grid shrink-0 place-items-center", className)}
      style={{ width: s.w + s.travel * 2, height: s.h, ["--skate-travel" as string]: `${s.travel}px` }}
    >
      <svg viewBox="0 0 40 29" width={s.w} height={s.h} className="cck-skate-ride overflow-visible" fill="none">
        <g className="cck-skate-trail cck-skate-trail-l" fill="#D97757">
          <rect x="0.5" y="9" width="5" height="1.4" rx="0.7" />
          <rect x="1.8" y="13" width="3.7" height="1.4" rx="0.7" opacity="0.7" />
          <rect x="0" y="17" width="5.5" height="1.4" rx="0.7" opacity="0.45" />
        </g>
        <g className="cck-skate-trail cck-skate-trail-r" fill="#D97757">
          <rect x="34.5" y="9" width="5" height="1.4" rx="0.7" />
          <rect x="34.5" y="13" width="3.7" height="1.4" rx="0.7" opacity="0.7" />
          <rect x="34.5" y="17" width="5.5" height="1.4" rx="0.7" opacity="0.45" />
        </g>
        <g className="cck-skate-body">
          <g transform="translate(8 6)" shapeRendering="crispEdges">
            <path fillRule="evenodd" clipRule="evenodd" fill="#D97757" d={CLAWD_BODY} />
            <path fill="#141413" d={CLAWD_EYES} />
          </g>
        </g>
        <path fill="currentColor" d="M4.3 20.4Q5.2 22.2 7.4 22.2H32.6Q34.8 22.2 35.7 20.4L36.6 20.8Q35.6 23.8 32.6 23.8H7.4Q4.4 23.8 3.4 20.8Z" />
        <rect x="10.6" y="23.6" width="2.8" height="1.1" fill="currentColor" />
        <rect x="26.6" y="23.6" width="2.8" height="1.1" fill="currentColor" />
        {[12, 28].map((cx) => (
          <g key={cx} className="cck-skate-wheel">
            <circle cx={cx} cy="26.3" r="2.3" fill="currentColor" />
            <rect x={cx - 1.4} y="25.85" width="2.8" height="0.9" rx="0.45" fill="#D97757" />
          </g>
        ))}
      </svg>
    </span>
  );
}

export function ClaudeThinking({
  label = "Thinking...",
  showLabel = true,
  tone = "default",
  size = "sm",
  className,
  labelClassName,
}: {
  /** Read by screen readers always; shown beside Clawd when showLabel is true. */
  label?: string;
  showLabel?: boolean;
  /** "default" uses #78756E for the label and board (#C2C0B6 in dark mode); "inherit" takes the surrounding text colour (for filled buttons). */
  tone?: "default" | "inherit";
  size?: keyof typeof SIZES;
  className?: string;
  labelClassName?: string;
}) {
  return (
    <span role="status" aria-label={label} aria-live="polite" className={cn("inline-flex items-center gap-2", tone === "default" && "cck-think-muted", className)}>
      <SkatingClawd size={size} />
      {showLabel && (
        <span aria-hidden="true" className={cn("cck-think-label font-normal normal-case", size === "lg" ? "text-[16px]" : "text-[14px]", labelClassName)}>
          {label}
        </span>
      )}
    </span>
  );
}
