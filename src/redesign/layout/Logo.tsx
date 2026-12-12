import Image from "next/image";
import { CLAWD_BODY } from "@/redesign/ui/Clawd";
import { KE_MARK } from "@/redesign/summit/keMarkGeometry";

/** The community logo, from the live site (public/images/cck-logo.webp). */
export function LogoMark({ size = 38 }: { size?: number }) {
  return <Image src="/images/cck-logo.webp" alt="Claude Community Kenya logo" width={size} height={size} className="rounded-full" priority />;
}

export function Wordmark({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-serif text-[15.5px] leading-none tracking-[-0.01em] min-[400px]:text-[17px] sm:text-[18px] ${tone === "light" ? "text-on-dark" : "text-ink"}`}>
        Claude Community <span className={tone === "light" ? "text-clay-light" : "text-clay"}>Kenya</span>
      </span>
    </span>
  );
}

/**
 * The navbar logo since round 8: the top row of the KE hero mark (Claude silhouette and "KE"), drawn from the
 * same geometry, so on the home page the shrinking hero mark lands exactly on it. viewBox is the mark's top row.
 */
export const KE_NAV_ROW = 100; // mark units: the Claude and KE row spans y 0 to 100 of the wide mark
export function KeNavMark({ className }: { className?: string }) {
  const g = KE_MARK.wide;
  return (
    <svg data-site-logo-mark viewBox={`0 0 ${g.width} ${KE_NAV_ROW}`} className={className} aria-hidden="true" focusable="false">
      <path fill="var(--clay)" fillRule="evenodd" clipRule="evenodd" transform={g.clawd} d={CLAWD_BODY} />
      <path fill="currentColor" d={g.ke} />
    </svg>
  );
}
