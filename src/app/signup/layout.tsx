import type { Metadata, Viewport } from "next";

/**
 * /signup is a client component, so its metadata lives here — the same shape
 * its four sibling auth routes (login, forgot-password, reset-password,
 * verify-email) already use.
 *
 * `robots: index:false` matters more than the title: an account-creation form
 * has nothing to offer a search result, and sitemap.ts already documents auth
 * routes as deliberately omitted on the understanding that the routes
 * themselves carry the noindex. This was the one that didn't.
 */
export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Claude Community Kenya account to share your work and join events.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4EEE3" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1714" },
  ],
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
