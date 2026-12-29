import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import { ConditionalLayout } from "@/components/layout/ConditionalLayout";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { WebVitals } from "@/components/WebVitals";
import { isKaribuEnabled, isKaribuCanaryHit } from "@/lib/karibu/feature-flag";
import { getVisitorId, getAudienceCookie } from "@/lib/karibu/cookies";
import { type AudienceState } from "@/contexts/AudienceContext";
import { prisma } from "@/lib/prisma";
import { getSocialLinks } from "@/lib/social-links";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { ClosingPhotoProvider } from "@/contexts/ClosingPhotoContext";
import { getBandData } from "@/lib/band-data";
import { buildBandCopy } from "@/components/karibu/band-copy";
import { SITE_CONFIG, SITE_SELF_DESCRIPTION, SOCIAL_LINKS } from "@/lib/constants";
import "./globals.css";
import { serializeJsonLd } from "@/lib/json-ld"

const jetbrainsMono = JetBrains_Mono({
  preload: false,
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  preload: false,
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
  // One range keeps all four weights and avoids the per-weight Google Fonts query URLs.
  weight: "variable",
  display: "swap",
});

// Headlines and text are on every public page, so only they preload.
const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

// Text: Monaspace Neon (SIL Open Font License), cut down to Latin letters.
// The variable keeps its old name, which every page's text style reads.
const neon = localFont({
  variable: "--font-inter",
  src: [
    { path: "./fonts/monaspice-neon-Regular.woff", weight: "400", style: "normal" },
    { path: "./fonts/monaspice-neon-Medium.woff", weight: "500", style: "normal" },
    { path: "./fonts/monaspice-neon-Bold.woff", weight: "600 700", style: "normal" },
  ],
  adjustFontFallback: false,
  display: "swap",
});

// For quotes only, so a page without one never downloads it.
const neonItalic = localFont({
  preload: false,
  variable: "--font-display-italic",
  src: [{ path: "./fonts/monaspice-neon-Italic.woff", weight: "400 700", style: "italic" }],
  adjustFontFallback: false,
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4EEE3" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1714" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.claudekenya.org"),
  title: {
    default: "Claude Community Kenya",
    template: "%s | Claude Community Kenya",
  },
  description:
    SITE_SELF_DESCRIPTION,
  keywords: [
    "Claude",
    "Claude AI",
    "Claude Code",
    "Anthropic",
    "AI",
    "Kenya",
    "Developer Community",
    "Machine Learning",
    "Nairobi",
    "Mombasa",
    "AI Community Kenya",
    "Claude Community",
    "Claude Developer",
    "AI Meetup Kenya",
    "Claude Code Kenya",
    "Africa AI",
    "Claude API",
    "LLM Kenya",
  ],
  authors: [{ name: "Claude Community Kenya", url: "https://www.claudekenya.org" }],
  creator: "Claude Community Kenya",
  publisher: "Claude Community Kenya",
  category: "technology",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: [
      { url: "/favicon/apple-icon.png" },
      { url: "/favicon/apple-icon-57x57.png", sizes: "57x57" },
      { url: "/favicon/apple-icon-60x60.png", sizes: "60x60" },
      { url: "/favicon/apple-icon-72x72.png", sizes: "72x72" },
      { url: "/favicon/apple-icon-76x76.png", sizes: "76x76" },
      { url: "/favicon/apple-icon-114x114.png", sizes: "114x114" },
      { url: "/favicon/apple-icon-120x120.png", sizes: "120x120" },
      { url: "/favicon/apple-icon-144x144.png", sizes: "144x144" },
      { url: "/favicon/apple-icon-152x152.png", sizes: "152x152" },
      { url: "/favicon/apple-icon-180x180.png", sizes: "180x180" },
    ],
    other: [
      { rel: "msapplication-TileImage", url: "/favicon/ms-icon-144x144.png" },
    ],
  },
  openGraph: {
    title: "Claude Community Kenya",
    description:
      SITE_SELF_DESCRIPTION,
    url: "https://www.claudekenya.org",
    siteName: "Claude Community Kenya",
    locale: "en_KE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Claude Community Kenya",
  url: "https://www.claudekenya.org",
  logo: "https://www.claudekenya.org/images/cck-globe.webp",
  description:
    SITE_SELF_DESCRIPTION,
  sameAs: [SOCIAL_LINKS.twitter, SOCIAL_LINKS.discord, SOCIAL_LINKS.linkedin, SOCIAL_LINKS.instagram],
  contactPoint: {
    "@type": "ContactPoint",
    email: "claudecommunitykenya@gmail.com",
    contactType: "general",
  },
  areaServed: {
    "@type": "Country",
    name: "Kenya",
  },
};

const DEFAULT_CITIES = ["Nairobi", "Mombasa", "Kisumu"];

/**
 * SiteSettings.citiesActive is a JSON column that has been written both as a
 * real array and as a JSON-encoded string. Anything else (null, an object,
 * malformed text) falls back to the default list — this runs in the root
 * layout, so a throw here would 500 every page on the site.
 */
function parseCities(raw: unknown): string[] {
  const isStringArray = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((c) => typeof c === "string");
  if (isStringArray(raw) && raw.length > 0) return raw;
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isStringArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fall through to the default
    }
  }
  return DEFAULT_CITIES;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Read only: a layout may not set a cookie. src/proxy.ts sets it for every page
  // it matches; a path it skips (a missing file under /images) has none.
  const visitorId = await getVisitorId();
  const audienceCookie = await getAudienceCookie();
  const karibuEnabled = isKaribuEnabled();
  const canaryHit = karibuEnabled && visitorId !== null && isKaribuCanaryHit(visitorId);
  const [socialLinks, photos] = await Promise.all([getSocialLinks(), loadPublicPhotos()]);

  // Source of truth = DB session, not just the cookie.
  // The cck-audience cookie can fail to propagate when set from inside the
  // streaming /api/karibu tool response (response headers are sent before
  // tool.execute runs). Reading the DB also lets us hide the modal correctly
  // on /join (and every other post-Karibu page) for visitors whose cookie
  // write didn't land.
  const session =
    canaryHit && audienceCookie !== "skipped"
      ? await prisma.onboardingSession.findUnique({
          where: { cookieId: visitorId },
          select: {
            audience: true,
            intent: true,
            experience: true,
            name: true,
            city: true,
            language: true,
            skipped: true,
            completedAt: true,
          },
        })
      : null;

  const hasCompletedKaribu = !!(
    session?.audience && !session.skipped && session.completedAt
  );

  const showKaribu = canaryHit && !hasCompletedKaribu && audienceCookie !== "skipped";

  // ─── Sitewide band (Peter's canvas feedback, 2026-09-05: the clay strip
  // moves above the nav on every page). It carries one live sentence, built
  // from the latest and next events; see band-copy.ts for the three states.
  const [tickerSettings, bandData] = await Promise.all([
    prisma.siteSettings
      .findUnique({ where: { id: "default" }, select: { citiesActive: true } })
      .catch(() => null),
    getBandData(),
  ]);
  const citiesActive = parseCities(tickerSettings?.citiesActive);
  const bandCopy = buildBandCopy({ ...bandData, citiesActive });

  const audienceState: AudienceState = hasCompletedKaribu && session
    ? {
        audience: session.audience,
        intent: session.intent,
        experience: session.experience,
        name: session.name,
        city: session.city,
        language: session.language,
      }
    : {
        audience: null,
        intent: null,
        experience: null,
        name: null,
        city: null,
        language: null,
      };

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark persona-pro ${jetbrainsMono.variable} ${ibmPlexSans.variable} ${spaceGrotesk.variable} ${neonItalic.variable} ${neon.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        {/* Karibu theme + motion init — runs before paint.
         * 1. Enables the CSS hero entrance. Sections stay visible until observed.
         * 2. Sets data-theme only when the visitor made an explicit choice via
         *    KaribuThemeToggle; absent that, the CSS prefers-color-scheme media
         *    query in globals.css handles the system default. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){document.documentElement.classList.add('js');try{var t=localStorage.getItem('cck-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}var s=localStorage.getItem('cck-text');if(s==='small'||s==='large'){document.documentElement.setAttribute('data-text',s);}}catch(e){}})();",
          }}
        />
      </head>
      <body className="antialiased">
        <GoogleAnalytics />
        <WebVitals />
        <ClosingPhotoProvider value={photos.masthead.join}>
          <ConditionalLayout
            audienceState={audienceState}
            showKaribu={showKaribu}
            socialLinks={socialLinks}
            bandCopy={bandCopy}
          >
            {children}
          </ConditionalLayout>
        </ClosingPhotoProvider>
      </body>
    </html>
  );
}
