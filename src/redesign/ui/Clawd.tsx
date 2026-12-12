/**
 * Clawd, the Claude Code mascot, from clawdicons (MIT; see public/licenses/clawdicons-LICENSE.txt).
 * Rights to Clawd and the Claude marks sit with Anthropic. TODO(brand): confirm use with Anthropic before launch.
 */
/** Clawd body and eyes in a 24 x 15 grid, shared with the skating loader. */
export const CLAWD_BODY = "M20.998 5.949H24v3.102h-3v3.028h-1.487V15H18v-2.921h-1.487V15H15v-2.921H9V15H7.488v-2.921H6V15H4.487v-2.921H3V9.05H0V5.95h3V0h17.998v5.949zM6 5.949h1.488V3.102H6v2.847zm10.51 0H18V3.102h-1.49v2.847z";
export const CLAWD_EYES = "M6 3.102h1.488v2.847H6zM16.51 3.102H18v2.847h-1.49z";

export function Clawd({ className, eyes = true }: { className?: string; eyes?: boolean }) {
  return (
    <svg viewBox="0 0 24 20" className={className} aria-hidden="true" shapeRendering="crispEdges">
      <path fillRule="evenodd" clipRule="evenodd" fill="#d97757" d={CLAWD_BODY} />
      {eyes && <path fill="#141413" d={CLAWD_EYES} />}
    </svg>
  );
}
