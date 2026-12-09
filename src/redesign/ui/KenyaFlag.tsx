/**
 * The Flag of Kenya, drawn from the public-domain Wikimedia Commons file Flag_of_Kenya.svg
 * (viewBox -120 -80 240 160, ratio 2:3). Same geometry as the splash loader's flag.
 * Bands black, white, red, white, green at 6:1:6:1:6, with the red and white Maasai shield
 * and two crossed white spears in the centre. Official colours, never brand colours.
 * Inlined without <use> so several flags can sit on one page without clashing ids.
 */
const SPEAR = "M-1 55.426h2V-38c2-2 2-5 2-8 0-2 0-10-3-18.663C-3-56-3-48-3-46c0 3 0 6 2 8z";
const SHIELD = "M-19 -24C-16 -32 -6 -48 0 -48C6 -48 16 -32 19 -24C22 -16 24 -8 24 0C24 8 22 16 19 24C16 32 6 48 0 48C-6 48 -16 32 -19 24C-22 16 -24 8 -24 0C-24 -8 -22 -16 -19 -24Z";
const CRESCENT = "M19 24c3-8 5-16 5-24s-2-16-5-24c-3 8-5 16-5 24s2 16 5 24";
const DIAMOND = "M1 5.85s4 8 4 21-4 21-4 21z";

export const KENYA = { black: "#000000", red: "#BB0000", green: "#006600", white: "#FFFFFF" } as const;

/** Flag body in its own -120..120 by -80..80 space, for placing inside another SVG. */
export function KenyaFlagShape() {
  return (
    <g shapeRendering="geometricPrecision">
      <rect x="-120" y="-80" width="240" height="160" fill={KENYA.white} />
      <rect x="-120" y="-80" width="240" height="48" fill={KENYA.black} />
      <rect x="-120" y="-24" width="240" height="48" fill={KENYA.red} />
      <rect x="-120" y="32" width="240" height="48" fill={KENYA.green} />
      {[1, -1].map((sx) => (
        <g key={sx} transform={`scale(${sx} 1)`}>
          <path d={SPEAR} transform="rotate(30)" fill={KENYA.black} stroke={KENYA.black} strokeMiterlimit={10} />
          <path d={SPEAR} transform="rotate(30)" fill={KENYA.white} />
        </g>
      ))}
      <path d={SHIELD} fill={KENYA.red} />
      <path d={CRESCENT} fill={KENYA.black} />
      <path d={CRESCENT} transform="scale(-1 1)" fill={KENYA.black} />
      <g fill={KENYA.white}>
        <ellipse rx="4" ry="6" />
        <path d={DIAMOND} />
        <path d={DIAMOND} transform="scale(-1)" />
        <path d={DIAMOND} transform="scale(-1 1)" />
        <path d={DIAMOND} transform="scale(1 -1)" />
      </g>
    </g>
  );
}

/** The flag on its own, at 2:3. */
export function KenyaFlag({ className, title = "Flag of Kenya" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="-120 -80 240 160" className={className} role="img" aria-label={title}>
      <KenyaFlagShape />
    </svg>
  );
}

/**
 * A pole with the flag attached at the hoist. Units: 1 = one Clawd pixel. The flag is
 * `w` wide and w * 2/3 tall; its hoist edge sits on the pole. A very gentle wave (CSS,
 * none for reduced motion) keeps it readable.
 */
export function FlagOnPole({ x, top, height, w, pole = "#141413" }: { x: number; top: number; height: number; w: number; pole?: string }) {
  const s = w / 240;
  return (
    <g>
      <rect x={x - 0.6} y={top} width="1.2" height={height} fill={pole} shapeRendering="crispEdges" />
      <rect x={x - 1.1} y={top - 1.4} width="2.2" height="2.2" fill={pole} shapeRendering="crispEdges" />
      <g transform={`translate(${x + 0.6} ${top + 0.4})`}>
        <g className="cck-flag-wave">
          <g transform={`scale(${s}) translate(120 80)`}>
            <KenyaFlagShape />
          </g>
        </g>
      </g>
    </g>
  );
}
