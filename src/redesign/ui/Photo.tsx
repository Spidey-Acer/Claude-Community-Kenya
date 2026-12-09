import Image from "next/image";
import type { Photo as PhotoT } from "@/redesign/data/types";
import { cn } from "@/redesign/lib/format";

/**
 * Photo slot. Until `photo.src` is set (TODO(r2)), it renders a woven placeholder that is
 * clearly marked for a real community photo, with the planned alt text as its label.
 * When src is set it renders next/image. Add the R2 host to images.remotePatterns in next.config.ts.
 */
export function Photo({
  photo,
  className,
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority,
  label = true,
  tone = "sand",
}: { photo: PhotoT; className?: string; sizes?: string; priority?: boolean; label?: boolean; tone?: "sand" | "clay" | "ink" }) {
  if (photo.src) {
    return (
      <div className={cn(className?.includes("absolute") ? "" : "relative", "overflow-hidden bg-sand", className)}>
        <Image src={photo.src} alt={photo.alt} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const toneCls =
    tone === "clay"
      ? "bg-clay text-paper-card"
      : tone === "ink"
        ? "bg-night text-on-dark-soft"
        : "placeholder-weave text-ink-soft";
  return (
    <div role="img" aria-label={`${photo.alt} (photo coming soon)`} className={cn(className?.includes("absolute") ? "" : "relative", "isolate overflow-hidden", toneCls, className)}>
      {tone !== "sand" && (
        <div aria-hidden="true" className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle,currentColor_1.4px,transparent_1.8px)] [background-size:18px_18px]" />
      )}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 opacity-50" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M8 5l1.5-2h5L16 5" />
      </svg>
      {label && (
        <span className="absolute bottom-3 left-3 right-3 truncate font-mono text-[10px] uppercase tracking-[0.16em] opacity-80">
          Community photo · {photo.caption ?? photo.alt}
        </span>
      )}
    </div>
  );
}
