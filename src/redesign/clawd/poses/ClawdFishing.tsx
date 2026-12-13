/** Clawd fishing: sitting on a crate, a rod held out with the line dropping to a red float. */
import { ClawdBody, PoseSvg, type PoseProps } from "./ClawdBase";

export function ClawdFishing(props: PoseProps) {
  return (
    <PoseSvg viewBox="0 0 46 30" {...props}>
      {/* Rod from the right hand, line and float */}
      <path d="M27 18 L43 2" stroke="#5b3d27" strokeWidth="0.9" strokeLinecap="round" shapeRendering="geometricPrecision" />
      <path d="M43 2 Q44.2 13 43.6 25" stroke="#f3efe6" strokeWidth="0.25" fill="none" shapeRendering="geometricPrecision" />
      <rect x="42.8" y="24.6" width="1.6" height="1.2" fill="#e2462f" />
      <rect x="42.8" y="25.8" width="1.6" height="0.8" fill="#f3efe6" />
      <ClawdBody x={3} y={11} />
      {/* Crate he sits on */}
      <rect x="5" y="26" width="20" height="4" fill="#8b6a46" />
      <rect x="5" y="27.6" width="20" height="0.6" fill="#6d5236" />
      {/* Bucket for the catch */}
      <rect x="0" y="25" width="4" height="5" fill="#6b7f8c" />
      <rect x="0" y="25" width="4" height="0.8" fill="#4f606b" />
    </PoseSvg>
  );
}
