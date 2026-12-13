/** Clawd water-skiing: leaning back on two skis, holding the tow rope, with a white wake behind. */
import { ClawdBody, PoseSvg, type PoseProps } from "./ClawdBase";

export function ClawdSkiing(props: PoseProps) {
  return (
    <PoseSvg viewBox="0 0 48 26" {...props}>
      {/* Wake and spray, behind and under the skis */}
      <g shapeRendering="geometricPrecision" fill="#ffffff">
        <path d="M40 22 Q46 17 48 20 Q45 23 40 24 Z" opacity=".75" />
        <path d="M36 23 Q42 19.5 46 22.5 Q41 25.5 34 25 Z" opacity=".9" />
        <path d="M6 24 Q20 22.4 38 23.2 Q24 26 6 25.4 Z" opacity=".7" />
        <circle cx="44" cy="16.5" r=".8" opacity=".8" />
        <circle cx="46.5" cy="18" r=".6" opacity=".7" />
        <circle cx="42" cy="15.5" r=".5" opacity=".7" />
      </g>
      {/* Tow rope and handle, off to the left */}
      <path d="M0 7 L12 14" stroke="#f3efe6" strokeWidth="0.35" shapeRendering="geometricPrecision" />
      <rect x="11.4" y="12.8" width="0.8" height="2.8" fill="#2b2b2a" />
      <ClawdBody x={12} y={7} transform="translate(0 15) skewX(-10) translate(0 -15)" />
      {/* Skis with upturned tips */}
      <rect x="9" y="22" width="30" height="1" fill="#1f5f8b" />
      <rect x="8" y="21" width="1.4" height="1.2" fill="#1f5f8b" />
    </PoseSvg>
  );
}
