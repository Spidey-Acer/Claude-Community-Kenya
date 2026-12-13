import { site } from "@/redesign/data/site";

export interface SearchItem {
  group: "Pages" | "Events" | "Learn" | "Blog";
  label: string;
  hint?: string;
  href: string;
  keywords?: string;
}

/** Slim search index built on the server. TODO(search): swap for Postgres full-text search when content grows. */
export function buildSearchIndex(): SearchItem[] {
  const pages: SearchItem[] = [
    ...site.nav.map((n) => ({ group: "Pages" as const, label: n.label, href: n.href })),
    { group: "Pages", label: "Join the community", href: "/join", keywords: "whatsapp discord welcome" },
    { group: "Pages", label: "Get involved: speak, volunteer, pitch", href: "/get-involved" },
    { group: "Pages", label: "FAQ", href: "/faq", keywords: "questions help" },
    { group: "Pages", label: "Code of conduct", href: "/code-of-conduct" },
    { group: "Pages", label: "Dashboard", href: "/dashboard", keywords: "member account" },
    { group: "Pages", label: "Sign in", href: "/login" },
  ];
  // One entry per href: the nav already lists /season, and the palette keys
  // items by href, so a repeat would warn and could drop a result.
  const seen = new Set<string>();
  return pages.filter((p) => (seen.has(p.href) ? false : (seen.add(p.href), true)));
}
