/**
 * The missing page: shown for any URL that has no page. Plain English, the
 * Clawd mascot, and three ways back into the site.
 */

import type { Metadata } from "next";
import { Button, Clawd, H1, LEAD, WRAP } from "@/components/karibu/kit";
import { getSocialLinks } from "@/lib/social-links";

export const metadata: Metadata = {
  title: "404 — Page Not Found | Claude Community Kenya",
  description: "The page you're looking for doesn't exist. Navigate back to Claude Community Kenya.",
};

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Events", href: "/events" },
  { label: "Learn", href: "/resources" },
];

export default async function NotFound() {
  const { discord } = await getSocialLinks();
  return (
    <div className={`${WRAP} flex min-h-[70vh] items-center py-16`}>
      <div className="w-full max-w-xl">
        <Clawd size="md" />
        <h1 className={`${H1} mb-3 mt-6`}>This page is not here</h1>
        <p className={LEAD}>The link may be old, or the page may have moved.</p>

        <nav className="mt-8 flex flex-wrap gap-3" aria-label="Suggested pages">
          {navLinks.map((link) => (
            <Button key={link.href} href={link.href} variant="outline">
              {link.label}
            </Button>
          ))}
        </nav>

        {discord && (
          <p className="mt-10 border-t border-sand pt-6 font-inter text-small text-ink-muted">
            Think this is a broken link?{" "}
            <a
              href={discord}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-clay underline underline-offset-2 hover:text-clay-dark"
            >
              Tell us on Discord
            </a>
            .
          </p>
        )}
      </div>
    </div>
  );
}
