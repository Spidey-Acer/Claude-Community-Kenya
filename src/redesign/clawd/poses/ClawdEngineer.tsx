/** Clawd as an engineer: a yellow hard hat and an open laptop on a small toolbox. */
import { ClawdBody, PoseSvg, type PoseProps } from "./ClawdBase";

export function ClawdEngineer(props: PoseProps) {
  return (
    <PoseSvg viewBox="0 0 40 23" {...props}>
      {/* Hard hat: dome, ridge and brim */}
      <rect x="6" y="4" width="20" height="3.5" fill="#f2b632" />
      <rect x="14" y="3" width="4" height="1" fill="#f2b632" />
      <rect x="15" y="4" width="2" height="3.5" fill="#d99a1c" />
      <rect x="4.5" y="7" width="23" height="1.2" fill="#d99a1c" />
      <ClawdBody x={4} y={8} />
      {/* Toolbox */}
      <rect x="28" y="19" width="11" height="4" fill="#b8402e" />
      <rect x="28" y="20.4" width="11" height="0.6" fill="#8a2f22" />
      {/* Laptop on the toolbox, screen glowing */}
      <rect x="29" y="12" width="9" height="6.4" fill="#2b2b2a" />
      <rect x="29.8" y="12.8" width="7.4" height="4.8" fill="#9fd6f2" />
      <rect x="30.6" y="13.8" width="4" height="0.8" fill="#2b2b2a" opacity=".5" />
      <rect x="30.6" y="15.4" width="5.4" height="0.8" fill="#2b2b2a" opacity=".5" />
      <rect x="28" y="18.4" width="11" height="0.6" fill="#4a4a48" />
    </PoseSvg>
  );
}
