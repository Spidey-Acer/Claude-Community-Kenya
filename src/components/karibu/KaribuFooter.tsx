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
 */

import Link from "next/link";
import Image from "next/image";
import { useSocialLinks } from "@/contexts/SocialLinksContext";
import { NewTabNote, WRAP } from "@/components/karibu/kit";
import { KaribuNewsletterForm } from "@/components/karibu/KaribuNewsletterForm";
import { FOOTER_EXPLORE, FOOTER_GET_INVOLVED, type FooterLink } from "@/components/karibu/footer-links";

const ROW_LINK = "flex min-h-11 items-center font-inter text-small text-ink transition-colors hover:text-clay";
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
    <footer className="border-t border-sand bg-paper-alt">
      <div
        className={`${WRAP} flex flex-col gap-5 pb-[calc(2rem+var(--spacing-tabs)+env(safe-area-inset-bottom))] pt-8 [body:has([data-action-bar])_&]:pb-[calc(2rem+var(--spacing-tabs)+76px+env(safe-area-inset-bottom))] lg:pb-8 lg:[body:has([data-action-bar])_&]:pb-8`}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <Image
              src="/images/cck-logo.webp"
              alt=""
              width={34}
              height={34}
              className="h-[34px] w-[34px] rounded-full"
            />
            <span className="font-display text-body font-medium text-ink">Claude Community Kenya</span>
          </div>
          <p className="max-w-[460px] font-inter text-small text-ink-soft">
            An independent, volunteer-run community for people in Kenya learning and building with Claude.
          </p>
        </div>

        <nav id="site-links" aria-label="Footer" className="grid scroll-mt-16 grid-cols-2 gap-x-4">
          <FooterGroup title="Explore" items={FOOTER_EXPLORE} />
          <FooterGroup title="Take part" items={FOOTER_GET_INVOLVED} />
        </nav>

        <div>
          <h2 className={GROUP_HEADING}>Follow</h2>
          <ul className="flex flex-wrap gap-x-5">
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

        <KaribuNewsletterForm />

        <div className="flex flex-col gap-2 font-inter text-caption text-ink-muted">
          <p>
            Independently operated. Anthropic-supported via the Claude Community Ambassadors program (event
            funding + API credits). Views expressed here are community-held, not Anthropic&apos;s positions.
            &ldquo;Claude&rdquo; is a trademark of Anthropic PBC.
          </p>
          <p>© 2026 Claude Community Kenya. A community, not a product.</p>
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
