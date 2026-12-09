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
  "inline-flex min-h-ctl w-full items-center justify-center gap-2 rounded-full border border-ink text-ink px-5 font-inter text-body font-semibold transition-colors hover:bg-ink/10 active:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 sm:w-auto";

export function CtaBand({
  heading = "Come build with us.",
  body = "No fees, no application. Say hi, tell us your city and what you're curious about, and come to the next meetup.",
  className,
}: CtaBandProps) {
  const { whatsapp, discord } = useSocialLinks();

  return (
    <div className={`cck-card tone-clay !block space-y-4 sm:p-8 ${className ?? ""}`}>
      <div className="space-y-1">
        <h2 className="cck-card-title sm:!text-title-sm">{heading}</h2>
        <p className="cck-card-body max-w-prose">{body}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        {whatsapp && (
          <Button href={whatsapp} external className="w-full !bg-ink !text-[var(--t-bg)] hover:opacity-90 sm:w-auto">
            Join on WhatsApp
          </Button>
        )}
        {!whatsapp && !discord && (
          <Button href="/join" className="w-full !bg-ink !text-[var(--t-bg)] hover:opacity-90 sm:w-auto">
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
