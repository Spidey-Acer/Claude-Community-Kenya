/**
 * Claude, rigged (round 11). The same pixel mascot as the rest of the site (the clawdicons Clawd shape,
 * 24 x 15 grid), split into parts so it can act: body, two eyes, two arms, four legs.
 * Eyes slide inside the face to look; arms rise to cover the eyes; one arm drops a little to peek;
 * the body bounces when glad and shakes when something is wrong. All motion is CSS transforms.
 */
export type RigMode = "idle" | "watch" | "cover" | "peek" | "happy" | "sad" | "think";

const CREAM = "#fbf7f0";
const PAW = "#ecdcc7";
const PAW_SHADE = "#c79f80";
const INK = "#23201b";

export function ClaudeRig({ mode, lookX, lookY, blink, className }: { mode: RigMode; lookX: number; lookY: number; blink: boolean; className?: string }) {
  const covered = mode === "cover" || mode === "peek";
  const ex = covered ? 0 : lookX * 1.05;
  const ey = covered ? 0 : lookY * 0.75;
  const turn = covered || mode === "happy" || mode === "sad" ? 0 : lookX * 0.35;
  const shut = blink && !covered && mode !== "happy";
  return (
    <svg viewBox="-1 -5 26 21" className={className} aria-hidden="true" focusable="false" shapeRendering="crispEdges" data-mode={mode}>
      <g className="cck-rig-body" style={{ transform: `translateX(${turn}px)` }}>
        <g className={mode === "happy" ? "cck-rig-hop" : mode === "sad" ? "cck-rig-shake" : mode === "idle" ? "cck-rig-breathe" : undefined}>
          {/* legs */}
          <g fill={CREAM}>
            <rect x="4.487" y="12" width="1.513" height="3" />
            <rect x="7.488" y="12" width="1.512" height="3" />
            <rect x="15" y="12" width="1.513" height="3" />
            <rect x="18" y="12" width="1.513" height="3" />
          </g>
          {/* body */}
          <rect x="3" y="0" width="17.998" height="12.08" fill={CREAM} />
          {/* eyes */}
          <g className="cck-rig-eyes" style={{ transform: `translate(${ex}px, ${ey}px)` }}>
            {mode === "happy" ? (
              <g fill={INK}>
                <rect x="5.6" y="4.6" width="0.7" height="0.7" /><rect x="6.3" y="3.9" width="0.9" height="0.7" /><rect x="7.2" y="4.6" width="0.7" height="0.7" />
                <rect x="16.1" y="4.6" width="0.7" height="0.7" /><rect x="16.8" y="3.9" width="0.9" height="0.7" /><rect x="17.7" y="4.6" width="0.7" height="0.7" />
              </g>
            ) : (
              <g fill={INK} className="cck-rig-lids" style={{ transform: shut ? "scaleY(0.12)" : mode === "sad" ? "scaleY(0.7)" : "scaleY(1)" }}>
                <rect x="6" y="3.102" width="1.488" height="2.847" />
                <rect x="16.51" y="3.102" width="1.49" height="2.847" />
              </g>
            )}
            {mode === "sad" && (
              <g fill={INK}>
                <rect x="5.4" y="2.1" width="2.2" height="0.55" transform="rotate(-14 6.5 2.4)" />
                <rect x="16.4" y="2.1" width="2.2" height="0.55" transform="rotate(14 17.5 2.4)" />
              </g>
            )}
          </g>
          {/* mouth only for strong feelings */}
          {mode === "sad" && <rect x="11.1" y="8" width="1.8" height="1.1" fill={INK} />}
          {mode === "happy" && <g fill={INK}><rect x="10.2" y="7.6" width="0.7" height="0.7" /><rect x="10.9" y="8.3" width="2.2" height="0.7" /><rect x="13.1" y="7.6" width="0.7" height="0.7" /></g>}
          {/* arms: at rest they are the side nubs; raised they cover the eyes (a shaded paw so the cover reads) */}
          <Arm side="left" mode={mode} />
          <Arm side="right" mode={mode} />
        </g>
      </g>
    </svg>
  );
}

function Arm({ side, mode }: { side: "left" | "right"; mode: RigMode }) {
  const covered = mode === "cover" || mode === "peek";
  const dir = side === "left" ? 1 : -1;
  const lift = side === "right" && mode === "peek" ? -1.45 : -3.05;
  const t = covered ? `translate(${5.4 * dir}px, ${lift}px)` : mode === "happy" ? `translate(${-0.6 * dir}px, -2.2px)` : "none";
  const x = side === "left" ? 0 : 21;
  return (
    <g className="cck-rig-arm" style={{ transform: t }}>
      {covered && <rect x={x} y="8.75" width="3" height="0.5" fill={PAW_SHADE} />}
      <rect x={x} y="5.949" width="3" height="3.102" fill={covered ? PAW : CREAM} />
      {covered && <rect x={x + 0.95} y="5.949" width="0.3" height="1.2" fill={PAW_SHADE} />}
      {covered && <rect x={x + 1.85} y="5.949" width="0.3" height="1.2" fill={PAW_SHADE} />}
    </g>
  );
}
