import { CLAWD_BODY, CLAWD_EYES } from "@/redesign/ui/Clawd";

/** Claude, small and quiet, for empty states. Decorative. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 15" className={className} aria-hidden="true" focusable="false" shapeRendering="crispEdges">
      <path fill="currentColor" fillRule="evenodd" d={CLAWD_BODY} />
      <path fill="var(--lib-card)" d={CLAWD_EYES} />
    </svg>
  );
}
