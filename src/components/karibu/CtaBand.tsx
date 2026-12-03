"use client";

/**
 * CtaBand: the clay closing band that ends every public page, built from kit
 * parts. It stays clay in both themes via the --band-bg/--on-band tokens, never
 * the theme-flipping --clay. WhatsApp is the kit `Button` (`onBand`). Discord
 * is a token-styled 52px link, because no kit variant reads as an outline on
 * the clay band (`onDark` uses the dark panel colours).
 */

import { Button, NewTabNote } from "@/components/karibu/kit";
import { useSocialLinks } from "@/contexts/SocialLinksContext";

interface CtaBandProps {
  heading?: React.ReactNode;
  body?: string;
  className?: string;
}

const DISCORD_LINK =
  "inline-flex min-h-ctl w-full items-center justify-center gap-2 rounded-ctl border border-on-band px-5 font-inter text-body font-semibold text-on-band transition-colors hover:bg-on-band/10 active:bg-on-band/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-band focus-visible:ring-offset-2 focus-visible:ring-offset-band-bg sm:w-auto";

export function CtaBand({
  heading = "Come build with us.",
  body = "No fees, no application. Say hi, tell us your city and what you're curious about, and come to the next meetup.",
  className,
}: CtaBandProps) {
  const { whatsapp, discord } = useSocialLinks();

  return (
    <div className={`space-y-4 rounded-panel bg-band-bg p-5 text-on-band sm:p-8 ${className ?? ""}`}>
      <div className="space-y-1">
        <h2 className="font-display text-title font-medium tracking-tight sm:text-title-sm">{heading}</h2>
        <p className="max-w-prose font-inter text-body">{body}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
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
          <a href={discord} target="_blank" rel="noopener noreferrer" className={DISCORD_LINK}>
            Join Discord
            <NewTabNote />
          </a>
        )}
      </div>
    </div>
  );
}
