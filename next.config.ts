import type { NextConfig } from "next"
import { ATTENDING_HEADER_SOURCE, buildAttendingCsp } from "./src/lib/attending/attending-path"
import { PUBLIC_REDIRECTS } from "./src/lib/redirects"

const CARD_ASSETS = ["./public/fonts/**", "./public/images/buildday/**"]

const nextConfig: NextConfig = {
  // sharp and archiver are native/stream-heavy and must not be bundled by the
  // server compiler — sharp in particular resolves a platform binary at
  // runtime, which webpack cannot follow. pdfkit reads its built-in font
  // metrics from node_modules at runtime and exceljs is a large CJS tree —
  // both must stay external to the bundle too.
  serverExternalPackages: ["bcryptjs", "sharp", "archiver", "pdfkit", "exceljs"],
  // Vercel's output file tracing misses sharp's platform packages (@img/*),
  // so the linux libvips .so never reaches /var/task and every sharp route
  // dies with ERR_DLOPEN_FAILED in production. Force-include them on the
  // routes that import sharp (directly or via gallery derivatives).
  outputFileTracingIncludes: {
    // The start page shows a picture only if its file is there. "*" stands for [slug].
    "/events/*/start": ["./public/images/guides/finale-start/*"],
    // A team's own page and its pictures: the page loads its preview picture's
    // code, so it needs sharp as well.
    "/impact-lab/results/**": ["./node_modules/@img/**"],
    "/api/showcase/media/finalize": ["./node_modules/@img/**"],
    "/api/admin/photos/finalize": ["./node_modules/@img/**"],
    "/api/admin/photos/presign": ["./node_modules/@img/**"],
    // The Build Day share card reads the kit fonts and the pre-rendered
    // arc+icon marks off the filesystem (`card-assets.ts`), from paths
    // built at runtime that tracing cannot follow. Every route that calls
    // `renderCard` gets them.
    "/impact-lab/results/[slug]/opengraph-image": CARD_ASSETS,
    "/impact-lab/results/[slug]/card/square": CARD_ASSETS,
    "/impact-lab/results/[slug]/card/portrait": CARD_ASSETS,
    "/impact-lab/results/[slug]/card/story": CARD_ASSETS,
    "/api/admin/impact-lab/results/card": CARD_ASSETS,
    // The migrations route reads `prisma/migrations/*/migration.sql` with a
    // runtime readdir, which tracing cannot follow.
    "/api/admin/db/migrations": ["./prisma/migrations/**"],
    "/api/admin/ops/health": ["./prisma/migrations/**"],
    "/admin/settings": ["./prisma/migrations/**"],
  },
  experimental: {
    optimizePackageImports: ["framer-motion", "lucide-react"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "wqjtoljjntwvtxfbyfgw.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      // Cloudflare R2 custom domain — gallery photos and their pre-generated
      // derivatives. Grid and lightbox pass `unoptimized` for these (the
      // renditions are already sized), but the hostname still has to be
      // allowed or next/image refuses the src outright.
      {
        protocol: "https",
        hostname: "media.claudekenya.org",
        pathname: "/**",
      },
      // GIPHY — a picked GIF can become a post's cover image, and the feed
      // card renders covers through next/image, so the media hosts
      // (media0–media4, i.giphy.com) must be allowed.
      {
        protocol: "https",
        hostname: "*.giphy.com",
        pathname: "/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },
  async redirects() {
    return [...PUBLIC_REDIRECTS]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        // The "I'm attending" card page: photo and email never leave the site.
        source: ATTENDING_HEADER_SOURCE,
        headers: [
          {
            key: "Content-Security-Policy",
            value: buildAttendingCsp(process.env.NODE_ENV === "development"),
          },
          // Replaces the site-wide value: this page alone may ask for the camera, to take the card's photo.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), interest-cohort=()" },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ]
  },
}

export default nextConfig
