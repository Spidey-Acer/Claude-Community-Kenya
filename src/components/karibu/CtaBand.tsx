"use client";

/**
 * CtaBand: the closing band that ends the public pages. The home page's photo
 * band, edge to edge, with a wave at the top and the footer's colour rising in
 * a second wave at the bottom. Callers keep it last on the page inside a
 * wrapper with `pb-16`; the band covers that space. The footer drops its rule
 * when it finds `data-closing-band`.
 */

import { Button, NewTabNote, SiteImage } from "@/components/karibu/kit";
import { WaveEdge } from "@/components/karibu/Wave";
import styles from "@/components/karibu/inner/Inner.module.css";
import { useClosingPhoto } from "@/contexts/ClosingPhotoContext";
import { useSocialLinks } from "@/contexts/SocialLinksContext";

interface CtaBandProps {
  heading?: React.ReactNode;
  body?: string;
  className?: string;
  /** Replaces the shared photo on a page that already opens with it. Must come from loadPublicPhotos(). */
  photo?: string | null;
}

const DISCORD_LINK =
  "inline-flex min-h-ctl w-full items-center justify-center gap-2 rounded-card px-5 font-inter text-body font-semibold transition-colors sm:w-auto";

export function CtaBand({
  heading = "Come build with us.",
  body = "No fees, no application. Say hi, tell us your city and what you're curious about, and come to the next meetup.",
  className = "",
  photo,
}: CtaBandProps) {
  const { whatsapp, discord } = useSocialLinks();
  const shared = useClosingPhoto();
  const src = photo === undefined ? shared : photo;

  return (
    <div data-closing-band="" className={`${styles.band} ${className}`}>
      {src && <SiteImage filteredPhoto src={src} alt="" fill sizes="100vw" className="object-cover" fallback={false} />}
      <WaveEdge className="top-[-1px] rotate-180 text-paper" />
      <h2 className={styles.heading}>{heading}</h2>
      <p>{body}</p>
      <div className={`${styles.bandButtons} mx-auto flex max-w-sm flex-col justify-center gap-3 sm:max-w-none sm:flex-row`}>
        {whatsapp && (
          <Button variant="onBand" href={whatsapp} external className="w-full sm:w-auto">
            Join on WhatsApp
          </Button>
        )}
        {!whatsapp && !discord && (
          <Button variant="onBand" href="/join" className="w-full sm:w-auto">
            Join the community
          </Button>
        )}
        {discord && (
          <a href={discord} target="_blank" rel="noopener noreferrer" className={`${DISCORD_LINK} ${styles.bandButton}`}>
            Join Discord
            <NewTabNote />
          </a>
        )}
      </div>
      <WaveEdge className="text-paper-alt" />
    </div>
  );
}
