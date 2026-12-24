/**
 * The missing page: shown for any URL that has no page. Plain English, the
 * Clawd mascot, and three ways back into the site.
 */

import type { Metadata } from "next";
import { Button, Clawd, LEAD, WRAP } from "@/components/karibu/kit";
import inner from "@/components/karibu/inner/Inner.module.css";
import { getSocialLinks } from "@/lib/social-links";

export const metadata: Metadata = {
  title: "404 — Page Not Found",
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
      <div className="w-full max-w-3xl">
        <Clawd size="md" />
        <h1 className={`${inner.title} mb-5 mt-6 text-ink`}>This page is not here</h1>
        <p className={LEAD}>The link may be old, or the page may have moved.</p>

        <nav className="mt-8 flex flex-wrap gap-3" aria-label="Suggested pages">
          {navLinks.map((link) => (
            <Button key={link.href} href={link.href} variant={link.href === "/" ? "primary" : "outline"}>
              {link.label}
            </Button>
          ))}
        </nav>

        {discord && (
          <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-sand pt-6">
            <p className={LEAD}>Think this is a broken link?</p>
            <Button href={discord} external variant="outline">Tell us on Discord</Button>
          </div>
        )}
      </div>
    </div>
  );
}
