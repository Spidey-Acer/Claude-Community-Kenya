/** Site-wide links and copy. TODO(cms): move to a settings table if organisers need to edit these. */
export const site = {
  name: "Claude Community Kenya",
  short: "CCK",
  url: "https://www.claudekenya.org",
  tagline: "Kenya's independent Claude builder community. Nairobi, Mombasa, Kisumu.",
  description:
    "A free, volunteer-run community for people in Kenya learning and building with Claude. Meetups, workshops and a WhatsApp room that answers questions.",
  email: "claudecommunitykenya@gmail.com",
  links: {
    whatsapp: "https://chat.whatsapp.com/HSNkqvKklyZBvI3zcpEMhX",
    discord: "https://discord.gg/CkD9QWjsHm",
    lumaNairobi: "https://luma.com/sbsa789m",
    lumaMombasa: "https://luma.com/vsf5re14",
    lumaGlobal: "https://luma.com/claudecommunity",
    // twitter: removed 2 December 2026. https://x.com/ClaudeCommunityKE returns 404 and no community handle could be verified.
    linkedin: "https://linkedin.com/company/claude-community-kenya",
    instagram: "https://instagram.com/claudecommunitykenya",
  },
  nav: [
    { href: "/events", label: "Events" },
    { href: "/resources", label: "Learn" },
    { href: "/showcase", label: "Showcase" },
    { href: "/gallery", label: "Gallery" },
    { href: "/season", label: "Season" },
    { href: "/blog", label: "Blog" },
    { href: "/reports", label: "Reports" },
    { href: "/about", label: "About" },
  ],
  disclaimer:
    "Independently operated. Anthropic-supported via the Claude Community Ambassadors program (event funding and API credits). Views expressed here are community-held, not Anthropic positions. \u201cClaude\u201d is a trademark of Anthropic PBC.",
} as const;
