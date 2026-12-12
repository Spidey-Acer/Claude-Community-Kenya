/**
 * Mount Kenya contour field. Drawn procedurally for this site: a jagged massif of nested
 * closed loops (deterministic, so server and client match). Decorative only.
 */
import { cn } from "@/redesign/lib/format";

function ring(cx: number, cy: number, rx: number, ry: number, seed: number, jag: number) {
  const n = 72;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    // Low-frequency wobble for terrain, a sharper term near the top for the twin peaks.
    const top = Math.max(0, -Math.sin(a));
    const wob =
      1 +
      0.06 * Math.sin(a * 3 + seed) +
      0.035 * Math.sin(a * 7 + seed * 1.7) +
      jag * top ** 6 * (0.5 + 0.5 * Math.cos(a * 9 + seed));
    const x = cx + Math.cos(a) * rx * wob;
    const y = cy + Math.sin(a) * ry * wob * (1 + 0.35 * top);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

export function ContourField({
  className,
  stroke = "var(--ink)",
  rings = 18,
  strokeOpacity = 0.08,
  drift = true,
}: { className?: string; stroke?: string; rings?: number; strokeOpacity?: number; drift?: boolean }) {
  const paths = Array.from({ length: rings }, (_, i) => {
    const t = (i + 1) / rings;
    return { d: ring(600, 470, 40 + t * 560, 22 + t * 300, i * 0.9, 0.18 * (1 - t) + 0.05), w: i % 5 === 4 ? 1.6 : 1 };
  });
  return (
    <svg aria-hidden="true" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className={cn("pointer-events-none", className)} fill="none">
      <g className={drift ? "cck-contour-drift" : undefined} stroke={stroke} strokeOpacity={strokeOpacity}>
        {paths.map((p, i) => (
          <path key={i} d={p.d} strokeWidth={p.w} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
