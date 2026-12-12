/**
 * Kenyan pattern library. Every motif is drawn only in the existing brand tokens.
 * - KikoiRule: woven coastal stripes as a thin rule
 * - BeadRing: concentric Maasai beadwork rings (decorative)
 * - BeadBand: a band of beaded triangles and diamonds
 * - Contours: Mount Kenya style contour lines for depth
 * - KenyaMap: the country outline with city pins
 * - KangaPlate: a kanga-bordered quote plate (blog pull quotes only)
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/redesign/lib/format";
import { CITIES, KENYA_LAMU, KENYA_MAINLAND, MOUNT_KENYA } from "./kenya-paths";

export function KikoiRule({ className, height = 6 }: { className?: string; height?: number }) {
  return <div aria-hidden="true" className={cn("kikoi w-full", className)} style={{ height }} />;
}

const BEAD_COLOURS = ["var(--clay)", "var(--ink)", "var(--paper-card)", "var(--clay-light)", "var(--sand-2)", "var(--clay-dark)"];

export function BeadRing({
  size = 320,
  rings = 7,
  className,
  style,
  spin = false,
}: { size?: number; rings?: number; className?: string; style?: CSSProperties; spin?: boolean }) {
  const c = 100;
  const items: ReactNode[] = [];
  for (let r = 0; r < rings; r++) {
    const radius = 16 + r * (80 / rings);
    const n = Math.round((2 * Math.PI * radius) / 7.2);
    const fill = BEAD_COLOURS[r % BEAD_COLOURS.length];
    const beadR = 2.3 + (r % 2) * 0.4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r * 0.3;
      items.push(
        <circle key={`${r}-${i}`} cx={(c + Math.cos(a) * radius).toFixed(2)} cy={(c + Math.sin(a) * radius).toFixed(2)} r={beadR} fill={fill} />,
      );
    }
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={cn(spin && "motion-safe:animate-[cck-spin_120s_linear_infinite]", className)}
      style={style}
    >
      <circle cx={c} cy={c} r={9} fill="var(--clay)" />
      <circle cx={c} cy={c} r={4} fill="var(--paper-card)" />
      {items}
    </svg>
  );
}

/** A horizontal band of beaded triangles, like the edge of a Maasai collar. */
export function BeadBand({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const bg = tone === "dark" ? "var(--ink)" : "var(--paper-alt)";
  const a = "var(--clay)";
  const b = tone === "dark" ? "var(--paper-card)" : "var(--ink)";
  const d = "var(--clay-light)";
  const id = `bb-${tone}`;
  return (
    <svg aria-hidden="true" className={cn("block h-6 w-full", className)} preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="48" height="24" patternUnits="userSpaceOnUse">
          <rect width="48" height="24" fill={bg} />
          <path d="M0 24 12 4 24 24Z" fill={a} />
          <path d="M24 24 36 4 48 24Z" fill={b} />
          <circle cx="24" cy="7" r="2.6" fill={d} />
          <circle cx="0" cy="7" r="2.6" fill={d} />
          <circle cx="48" cy="7" r="2.6" fill={d} />
          <path d="M12 13 15 17 12 21 9 17Z" fill="var(--paper-card)" />
          <path d="M36 13 39 17 36 21 33 17Z" fill={tone === "dark" ? "var(--ink)" : "var(--paper-card)"} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Topographic contour lines around a summit, for quiet depth behind sections. */
export function Contours({ className, stroke = "var(--sand-2)", opacity = 1 }: { className?: string; stroke?: string; opacity?: number }) {
  const rings = Array.from({ length: 14 }, (_, i) => i);
  return (
    <svg aria-hidden="true" viewBox="0 0 800 800" className={className} style={{ opacity }} fill="none">
      {rings.map((i) => {
        const r = 30 + i * 28;
        const w = 1 + (i % 4 === 0 ? 0.6 : 0);
        // A gently irregular loop so it reads as terrain, not a target.
        const k = (n: number) => (r + Math.sin(i * 1.7 + n) * (6 + i * 1.4)).toFixed(1);
        const d = `M ${400 - Number(k(0))} 400 C ${400 - Number(k(1))} ${400 - Number(k(2)) * 0.9}, ${400 + Number(k(3)) * 0.6} ${400 - Number(k(4))}, ${400 + Number(k(5))} ${400 - Number(k(6)) * 0.2} S ${400 + Number(k(7)) * 0.4} ${400 + Number(k(8))}, ${400 - Number(k(0))} 400 Z`;
        return <path key={i} d={d} stroke={stroke} strokeWidth={w} />;
      })}
    </svg>
  );
}

export function KenyaMap({
  className,
  showCities = true,
  stroke = "var(--ink)",
  fill = "transparent",
  label = true,
}: { className?: string; showCities?: boolean; stroke?: string; fill?: string; label?: boolean }) {
  return (
    <svg viewBox="-20 -10 540 650" className={className} role="img" aria-label="Map of Kenya with Nairobi, Mombasa and Kisumu marked">
      <defs>
        <pattern id="map-beads" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="7" cy="7" r="1.6" fill="var(--clay)" opacity="0.35" />
        </pattern>
      </defs>
      <path d={KENYA_MAINLAND} fill={fill} />
      <path d={KENYA_MAINLAND} fill="url(#map-beads)" />
      <path d={KENYA_MAINLAND} fill="none" stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
      <path d={KENYA_LAMU} fill="none" stroke={stroke} strokeWidth={2} strokeLinejoin="round" />
      {/* Mount Kenya */}
      <g transform={`translate(${MOUNT_KENYA.x} ${MOUNT_KENYA.y})`}>
        <path d="M-22 10 -6 -10 0 -18 6 -10 22 10Z" fill="var(--ink)" />
        <path d="M-6 -10 0 -18 6 -10 3 -8 0 -11 -3 -8Z" fill="var(--paper-card)" />
        {label && (
          <text x="28" y="4" fontSize="15" fill="var(--ink-soft)" fontFamily="var(--font-family-base)">
            Kirinyaga
          </text>
        )}
      </g>
      {showCities &&
        CITIES.map((c) => (
          <g key={c.name} transform={`translate(${c.x} ${c.y})`}>
            <circle r="16" fill="var(--clay)" opacity="0.18" />
            <circle r="7" fill="var(--clay)" stroke="var(--paper-card)" strokeWidth="3" />
            {label && (
              <text x={c.name === "Mombasa" ? -16 : 16} y={c.name === "Mombasa" ? -18 : 5} textAnchor={c.name === "Mombasa" ? "end" : "start"} fontSize="18" fontWeight="500" fill="var(--ink)" fontFamily="var(--font-family-base)">
                {c.name}
              </text>
            )}
          </g>
        ))}
    </svg>
  );
}

export function KangaPlate({ quote, attribution, className }: { quote: string; attribution: string; className?: string }) {
  return (
    <figure className={cn("kanga-frame rounded-sm bg-paper-card shadow-[var(--shadow-lift)]", className)}>
      <div className="px-8 py-10 text-center sm:px-14 sm:py-14">
        <p className="font-body text-[11px] uppercase tracking-[0.28em] text-clay">From the post</p>
        <blockquote className="mt-5 font-display text-3xl leading-tight text-ink sm:text-[2.6rem]">{quote}</blockquote>
        <figcaption className="mt-4 text-base text-ink-soft">{attribution}</figcaption>
      </div>
    </figure>
  );
}
