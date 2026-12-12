"use client";

import { usePathname } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/redesign/layout/SiteHeader";
import type { BandCopy } from "@/components/karibu/band-copy";
import { SiteFooter } from "@/redesign/layout/SiteFooter";
import { FooterGate } from "@/redesign/layout/FooterGate";
import { HeroProvider } from "@/redesign/layout/HeroProvider";
import { Splash } from "@/redesign/intro/Splash";
import { ErrorModalProvider } from "@/redesign/states/ErrorModalProvider";
import { SearchPalette } from "@/redesign/layout/SearchPalette";
import { buildSearchIndex } from "@/redesign/lib/search-index";
import { EasterEggs } from "@/components/EasterEggs";
import { PageTransition } from "@/components/layout/PageTransition";
import { SkinProvider } from "@/contexts/SkinContext";
import { AudienceProvider, type AudienceState } from "@/contexts/AudienceContext";
import { SocialLinksProvider } from "@/contexts/SocialLinksContext";
import type { SocialLinks } from "@/lib/social-links-schema";
import { KaribuBanner } from "@/components/karibu/KaribuBanner";
import { StreamingCleanup } from "@/components/layout/StreamingCleanup";
import { isLegacyChromePath } from "@/lib/chrome-path";
import { shouldShowOnboarding } from "@/components/layout/onboarding-paths";

const KaribuModal = dynamic(
  () => import("@/components/karibu/KaribuModal").then((m) => m.KaribuModal),
  { ssr: false },
);

export function ConditionalLayout({
  children,
  audienceState,
  showKaribu,
  socialLinks,
  bandCopy,
}: {
  children: React.ReactNode;
  audienceState: AudienceState;
  showKaribu: boolean;
  socialLinks: SocialLinks;
  bandCopy: BandCopy;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const isDashboard = pathname.startsWith("/dashboard");
  // /timer is a projector display for the room — no nav, no footer, no chrome
  // competing with a clock people read from across a hall.
  const isBareDisplay = pathname.startsWith("/timer") || pathname.startsWith("/judge");
  // Karibu (warm-light) is the default identity; the few routes still on the
  // Terminal Noir chrome are listed in isLegacyChromePath.
  const isKaribu = !isLegacyChromePath(pathname);

  if (isAdmin || isBareDisplay) {
    return (
      <>
        <StreamingCleanup />
        {children}
      </>
    );
  }

  // The member dashboard is a full app shell (UI Stacks), not a page under
  // the public header. Search still mounts so the sidebar palette works.
  if (isDashboard) {
    return (
      <SessionProvider>
        <SearchPalette items={buildSearchIndex()} />
        {children}
      </SessionProvider>
    );
  }

  return (
    <SessionProvider>
      <SkinProvider>
        <AudienceProvider value={audienceState}>
          <SocialLinksProvider value={socialLinks}>
            {isKaribu ? (
              /* Public pages: our redesign chrome (summit-season), carried over as is. */
              <HeroProvider>
                <ErrorModalProvider>
                  <div className="karibu cck-rd min-h-dvh">
                    <Splash />
                    <SiteHeader bandCopy={bandCopy} />
                    <main id="main-content">{children}</main>
                    <FooterGate>
                      <SiteFooter />
                    </FooterGate>
                    <SearchPalette items={buildSearchIndex()} />
                  </div>
                </ErrorModalProvider>
              </HeroProvider>
            ) : (
              <div>
                <a href="#main-content" className="skip-nav min-h-11">
                  Skip to main content
                </a>
                <Navbar />
                <main id="main-content">
                  <PageTransition>{children}</PageTransition>
                </main>
                {!isDashboard && <Footer />}
              </div>
            )}
            <EasterEggs />
            <KaribuBanner aboveTabs={isKaribu} />
            {/* StickyMobileCTA is parked, not removed: its scroll target
             * (#hero-email) only renders on Karibu routes, and this slot
             * only mounted on !isKaribu routes, so its tap always fell
             * through to scrollTo(top) instead of focusing the capture form.
             * Delete the component once isLegacyChromePath empties. */}
            {shouldShowOnboarding(pathname, showKaribu) && <KaribuModal />}
            <StreamingCleanup />
          </SocialLinksProvider>
        </AudienceProvider>
      </SkinProvider>
    </SessionProvider>
  );
}

