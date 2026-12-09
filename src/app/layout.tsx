import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ConditionalLayout } from "@/components/layout/ConditionalLayout";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { WebVitals } from "@/components/WebVitals";
import { isKaribuEnabled, isKaribuCanaryHit } from "@/lib/karibu/feature-flag";
import { ensureVisitorId, getAudienceCookie } from "@/lib/karibu/cookies";
import { type AudienceState } from "@/contexts/AudienceContext";
import { prisma } from "@/lib/prisma";
import { getSocialLinks } from "@/lib/social-links";
import { getBandData } from "@/lib/band-data";
import { buildBandCopy } from "@/components/karibu/band-copy";
import { SITE_SELF_DESCRIPTION } from "@/lib/constants";
import "./globals.css";
import { SPLASH_PREPAINT_SCRIPT } from "@/redesign/intro/Splash";
import { RevealInit } from "@/redesign/ui/RevealInit";
import { serializeJsonLd } from "@/lib/json-ld"

// The five fonts are stored in src/app/fonts (latin files from Google Fonts) and loaded with
// next/font/local. This avoids a build-time download from Google Fonts, which sometimes made
// Vercel builds fail (vercel/next.js#99114).
const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

const ibmPlexSans = localFont({
  src: "./fonts/ibm-plex-sans-latin.woff2",
  variable: "--font-ibm-plex-sans",
  weight: "400 700",
  display: "swap",
});

// ─── Public site type (UI redesign) ───
// Inter 400/500 for body copy, Inter Tight 500 for every heading. Both SIL
// Open Font Licence, self-hosted via next/font (no CDN). Inter Tight takes the
// --font-display variable the Karibu components already read, so Fraunces and
// Newsreader are no longer loaded.
const interTight = localFont({
  src: "./fonts/inter-tight-latin.woff2",
  variable: "--font-display",
  weight: "500",
  style: "normal",
  display: "swap",
});

// Fraunces italic, weight 300: only for the sitewide orange strip above the navbar, as on their live site.
const fraunces = localFont({
  src: "./fonts/fraunces-italic-latin.woff2",
  variable: "--font-band",
  weight: "300",
  style: "italic",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "400 500",
  style: "normal",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    // Dark is the default theme for every visitor (UI redesign).
    { media: "(prefers-color-scheme: light)", color: "#262624" },
    { media: "(prefers-color-scheme: dark)", color: "#262624" },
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
  alternates: {
    canonical: "https://www.claudekenya.org",
  },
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
    title: "Claude Community Kenya",
    description:
      SITE_SELF_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Claude Community Kenya",
  url: "https://www.claudekenya.org",
  logo: "https://www.claudekenya.org/images/cck-logo.webp",
  description:
    SITE_SELF_DESCRIPTION,
  sameAs: [
    "https://discord.gg/CkD9QWjsHm",
    "https://linkedin.com/company/claude-community-kenya",
  ],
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
  const visitorId = await ensureVisitorId();
  const audienceCookie = await getAudienceCookie();
  const karibuEnabled = isKaribuEnabled();
  const canaryHit = karibuEnabled && isKaribuCanaryHit(visitorId);
  const socialLinks = await getSocialLinks();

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
      className={`dark persona-pro ${jetbrainsMono.variable} ${ibmPlexSans.variable} ${interTight.variable} ${inter.variable} ${fraunces.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        {/* Karibu theme + motion init — runs before paint.
         * 1. Adds `.js` to <html> so the degrade-safe reveal CSS (globals.css)
         *    activates its hidden→visible transition. No JS → no `.js` →
         *    content stays fully visible (no legibility gated behind motion).
         * 2. Sets the theme: dark by default (UI redesign), light only when the
         *    visitor picked it in KaribuThemeToggle (or picked System and the
         *    device is in light mode). Writes data-theme for the Karibu tokens
         *    and the dark/light class for the HeroUI navbar. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement;d.classList.add('js');var t='dark';try{var s=localStorage.getItem('cck-theme');if(s==='light')t='light';else if(s==='system'&&window.matchMedia('(prefers-color-scheme: light)').matches)t='light';}catch(e){}d.setAttribute('data-theme',t);d.classList.remove(t==='dark'?'light':'dark');d.classList.add(t);new MutationObserver(function(){try{var s=localStorage.getItem('cck-theme');t=s==='light'||(s==='system'&&window.matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark';}catch(e){}if(d.getAttribute('data-theme')!==t||d.classList.contains(t==='dark'?'light':'dark')){d.classList.remove(t==='dark'?'light':'dark');d.classList.add(t);d.setAttribute('data-theme',t);}}).observe(d,{attributes:true,attributeFilter:['class','data-theme']});})();",
          }}
        />
        {/* Our redesign: the Claude splash intro decides before paint whether to play. */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_PREPAINT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <GoogleAnalytics />
        <WebVitals />
        <RevealInit />
        <ConditionalLayout
          audienceState={audienceState}
          showKaribu={showKaribu}
          socialLinks={socialLinks}
          bandCopy={bandCopy}
        >
          {children}
        </ConditionalLayout>
      </body>
    </html>
  );
}
