/**
 * Clawd pictogram figures for the role deck: Clawd plus a simple prop, drawn for this site.
 * Clawd is the Claude Code mascot from clawdicons (MIT; see public/licenses/clawdicons-LICENSE.txt).
 * Rights to Clawd and the Claude marks sit with Anthropic. TODO(brand): confirm use with Anthropic before launch.
 */
import { cn } from "@/redesign/lib/format";
import { FlagOnPole } from "@/redesign/ui/KenyaFlag";

const BODY =
  "M20.998 5.949H24v3.102h-3v3.028h-1.487V15H18v-2.921h-1.487V15H15v-2.921H9V15H7.488v-2.921H6V15H4.487v-2.921H3V9.05H0V5.95h3V0h17.998v5.949zM6 5.949h1.488V3.102H6v2.847zm10.51 0H18V3.102h-1.49v2.847z";
const EYES = "M6 3.102h1.488v2.847H6zM16.51 3.102H18v2.847h-1.49z";

function Body({ x, y, s = 1, bob }: { x: number; y: number; s?: number; bob?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={bob ? "cck-clawd-bob" : undefined}>
        <path fillRule="evenodd" clipRule="evenodd" fill="#d97757" d={BODY} />
        <path fill="#141413" d={EYES} />
      </g>
    </g>
  );
}

export type Figure = "typing" | "presenting" | "flag" | "pair";

export function ClawdFigure({ kind, className, onDark = false }: { kind: Figure; className?: string; onDark?: boolean }) {
  const ink = onDark ? "var(--on-dark-muted)" : "var(--ink)";
  return (
    <svg viewBox="0 0 64 44" className={cn("overflow-visible", className)} aria-hidden="true" shapeRendering="crispEdges">
      {kind === "typing" && (
        <>
          <Body x={14} y={10} s={1.2} bob />
          <rect x="22" y="30" width="26" height="2" fill={ink} />
          <path d="M24 30l3-9h18l-3 9z" fill="var(--ink-soft)" />
          <rect x="33" y="24" width="3" height="2" fill="var(--clay-light)" className="cck-blink" />
        </>
      )}
      {kind === "presenting" && (
        <>
          <rect x="34" y="4" width="26" height="18" fill="var(--paper-card)" stroke={ink} strokeWidth="1.5" />
          <path d="M38 17l5-5 4 3 6-7" stroke="var(--clay)" strokeWidth="2" fill="none" />
          <rect x="46" y="22" width="2" height="16" fill={ink} />
          <Body x={4} y={18} s={1.1} bob />
          <rect x="30" y="20" width="6" height="1.6" fill={ink} />
        </>
      )}
      {kind === "flag" && (
        <>
          <FlagOnPole x={40} top={3} height={37} w={22} pole={ink} />
          <Body x={8} y={20} s={1.1} bob />
        </>
      )}
      {kind === "pair" && (
        <>
          <Body x={2} y={18} s={1} bob />
          <Body x={36} y={18} s={1} />
          <rect x="26" y="25" width="12" height="3" fill="#d97757" />
          <path d="M30 6l2-3 2 3-2 3z" fill="var(--clay)" />
        </>
      )}
    </svg>
  );
}
