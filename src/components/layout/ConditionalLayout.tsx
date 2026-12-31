"use client";

import { usePathname } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { KaribuNav } from "@/components/karibu/KaribuNav";
import { KaribuFooter } from "@/components/karibu/KaribuFooter";
import { Marquee } from "@/components/karibu/Marquee";
import type { BandCopy } from "@/components/karibu/band-copy";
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
  /** The one live sentence for the sitewide band, built in the root layout. */
  bandCopy: BandCopy;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const isDashboard = pathname.startsWith("/dashboard");
  // /timer is a projector display for the room — no nav, no footer, no chrome
  // competing with a clock people read from across a hall. So is /new-year.
  const isBareDisplay = pathname.startsWith("/timer") || pathname.startsWith("/judge") || pathname === "/new-year";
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

  return (
    <SessionProvider>
      <SkinProvider>
        <AudienceProvider value={audienceState}>
          <SocialLinksProvider value={socialLinks}>
            <div className={isKaribu ? "karibu" : undefined}>
              <a href="#main-content" className="skip-nav min-h-11">
                Skip to main content
              </a>
              {isKaribu && pathname !== "/" && <Marquee {...bandCopy} />}
              {isKaribu ? <KaribuNav /> : <Navbar />}
              <main id="main-content">
                <PageTransition>{children}</PageTransition>
              </main>
              {/* Keep any live results or booking link clear of the home cover. */}
              {pathname === "/" && bandCopy.href && <Marquee {...bandCopy} />}
              {isKaribu ? <KaribuFooter /> : !isDashboard && <Footer />}
            </div>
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

