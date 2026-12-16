/**
 * Photo: a real photo shown clean, with its caption underneath. Never put text
 * on top of it. The frame has a fixed aspect ratio so the page does not jump
 * while the image loads. The one exception is the home desktop hero, built
 * separately in KaribuHome (Peter's ruling, 7 Dec 2026), not with this component.
 */

import { SiteImage } from "@/components/karibu/kit/SiteImage";

type PhotoRatio = "4/3" | "3/2" | "1/1";

const RATIO_CLASS: Record<PhotoRatio, string> = {
  "4/3": "aspect-[4/3]",
  "3/2": "aspect-[3/2]",
  "1/1": "aspect-square",
};

interface PhotoProps {
  src: string;
  alt: string;
  caption: string;
  ratio?: PhotoRatio;
  priority?: boolean;
  /** The `sizes` attribute for the image, so the browser fetches a fitting file. */
  sizes: string;
}

export function Photo({ src, alt, caption, ratio = "4/3", priority = false, sizes }: PhotoProps) {
  return (
    <figure>
      <div className={`relative w-full overflow-hidden rounded-card bg-paper-alt ${RATIO_CLASS[ratio]}`}>
        <SiteImage filteredPhoto src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" />
      </div>
      <figcaption className="mt-2 font-inter text-caption text-ink-muted">{caption}</figcaption>
    </figure>
  );
}
