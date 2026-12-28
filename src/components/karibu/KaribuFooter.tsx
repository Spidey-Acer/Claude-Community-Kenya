"use client";

/**
 * KaribuFooter: the compact light footer. Logo and one-line description, two
 * link groups in a two-column grid, a Follow row, the email sign-up on one
 * row and the small print. `id="site-links"` is the target of the Menu tab,
 * so without JavaScript the tab jumps here. Link targets live in
 * `footer-links.ts`. Social URLs come from `useSocialLinks()` (admin
 * configured); a platform with no URL is omitted, never a dead link.
 *
 * The bottom padding carries the clearance for the fixed phone tabs, so no
 * other element needs to reserve that space.
 *
 * Desktop (lg+, Peter's desktop-pass ruling 7 Dec 2026): one grid of four
 * columns. Brand over the email sign-up on the left; Explore, Take part and
 * Follow as three link columns beside it; the small print in a ruled bottom
 * bar. Phones keep the stacked order above, unchanged.
 */

import Link from "next/link";
import { SiteImage } from "@/components/karibu/kit/SiteImage";
import { useSocialLinks } from "@/contexts/SocialLinksContext";
import { NewTabNote, WRAP } from "@/components/karibu/kit";
import { SITE_SELF_DESCRIPTION } from "@/lib/constants";
import { KaribuNewsletterForm } from "@/components/karibu/KaribuNewsletterForm";
import { FOOTER_EXPLORE, FOOTER_GET_INVOLVED, type FooterLink } from "@/components/karibu/footer-links";

const ROW_LINK = "flex min-h-11 items-center font-inter text-small text-ink transition-colors hover:text-clay lg:min-h-9";
const GROUP_HEADING = "font-inter text-caption font-semibold text-ink-muted";

export function KaribuFooter() {
  const links = useSocialLinks();
  const socials = [
    { label: "WhatsApp", href: links.whatsapp },
    { label: "Discord", href: links.discord },
    { label: "Twitter / X", href: links.twitter },
    { label: "LinkedIn", href: links.linkedin },
    { label: "Instagram", href: links.instagram },
    { label: "YouTube", href: links.youtube },
    { label: "GitHub", href: links.github },
  ].filter((social): social is { label: string; href: string } => Boolean(social.href));

  return (
    <footer className="border-t border-sand bg-paper-alt [body:has([data-closing-band])_&]:border-t-0">
      <div
        className={`${WRAP} flex flex-col gap-5 pb-[calc(2rem+var(--spacing-tabs)+env(safe-area-inset-bottom))] pt-8 [body:has([data-action-bar])_&]:pb-[calc(2rem+var(--spacing-tabs)+76px+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(340px,1.6fr)_2fr_1fr] lg:grid-rows-[auto_1fr_auto] lg:gap-x-12 lg:gap-y-8 lg:pb-10 lg:pt-14 lg:[body:has([data-action-bar])_&]:pb-10`}
      >
        <div className="flex flex-col gap-2 lg:col-start-1 lg:row-start-1">
          <div className="flex items-center gap-2.5">
            <SiteImage
              fallback={false}
              src="/images/cck-logo.webp"
              alt=""
              width={34}
              height={34}
              className="h-[34px] w-[34px] rounded-full"
            />
            <span className="font-display text-body font-medium text-ink">Claude Community Kenya</span>
          </div>
          <p className="max-w-[460px] font-inter text-body sm:text-small text-ink-soft">
            {SITE_SELF_DESCRIPTION}
          </p>
        </div>

        <nav id="site-links" aria-label="Footer" className="grid scroll-mt-16 grid-cols-2 gap-x-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-x-12">
          <FooterGroup title="Explore" items={FOOTER_EXPLORE} />
          <FooterGroup title="Take part" items={FOOTER_GET_INVOLVED} />
        </nav>

        <div className="lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <h2 className={GROUP_HEADING}>Follow</h2>
          <ul className="flex flex-wrap gap-x-5 lg:flex-col lg:flex-nowrap">
            {socials.map((social) => (
              <li key={social.label}>
                <a href={social.href} target="_blank" rel="noopener noreferrer" className={ROW_LINK}>
                  {social.label}
                  <NewTabNote />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <KaribuNewsletterForm />
        </div>

        <div className="flex flex-col gap-2 font-inter text-caption text-ink-muted lg:col-span-3 lg:row-start-3 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:border-t lg:border-sand lg:pt-6">
          <p className="lg:max-w-[780px]">
            Independently operated. Anthropic-supported via the Claude Community Ambassadors program (event
            funding and other support). Views expressed here are community-held, not Anthropic&apos;s positions.
            &ldquo;Claude&rdquo; is a trademark of Anthropic PBC.
          </p>
          <p className="lg:shrink-0">© 2026 Claude Community Kenya. A community, not a product.</p>
        </div>
      </div>
    </footer>
  );
}

/** One link group: a heading over a real list of 44px rows. */
function FooterGroup({ title, items }: { title: string; items: readonly FooterLink[] }) {
  return (
    <div>
      <h2 className={GROUP_HEADING}>{title}</h2>
      <ul>
        {items.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={ROW_LINK}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
