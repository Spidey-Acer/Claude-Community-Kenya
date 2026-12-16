// ─── Site Metadata ───
export const SITE_CONFIG = {
  name: "Claude Community Kenya",
  shortName: "CCK",
  title: "Claude Community Kenya",
  description:
    "Anthropic-supported Claude developer community — building, learning, and shipping with Claude.",
  url: "https://www.claudekenya.org",
  locale: "en_KE",
  twitterHandle: "@ClaudeCodeKenya",
} as const;

// ─── Self-description ───
// The one-sentence answer to "what is this community?". Reuse it; do not reword it per page.
export const SITE_SELF_DESCRIPTION =
  "An independent, volunteer-run community for people in Kenya learning and building with Claude.";

// Defining page-level openGraph replaces the inherited image, too.
export const COMMUNITY_SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: SITE_CONFIG.name,
} as const;

// ─── Navigation Links ───
export interface NavLink {
  label: string;
  href: string;
  description?: string;
  children?: ReadonlyArray<NavLink>;
}

export const NAV_LINKS: ReadonlyArray<NavLink> = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  {
    label: "Events",
    href: "/events",
    children: [
      { label: "All Events", href: "/events", description: "Upcoming meetups, workshops, and past recaps." },
    ],
  },
  {
    label: "Learn",
    href: "/resources",
    children: [
      { label: "Resources", href: "/resources", description: "Guides for Claude Code, the API, and production." },
      { label: "Blog", href: "/blog", description: "Posts from the community and organizers." },
      { label: "FAQ", href: "/faq", description: "Common questions about CCK." },
    ],
  },
  {
    // Labelled to match its own destination (same convention as "Events" ->
    // /events and "Learn" -> /resources above) — /community IS the Tools &
    // Prompts feed, so this is the only nav entry for that href. A second
    // "Community" label used to point at the same URL; removed rather than
    // renaming this one, since /join if that were the copy already exists on
    // its own href for the join flow.
    label: "Tools & Prompts",
    href: "/showcase",
    children: [
      { label: "Showcase", href: "/showcase", description: "What members are building right now — share yours." },
      { label: "Team", href: "/about#team", description: "Organisers, ambassadors, and contributors." },
    ],
  },
] as const;

// ─── Social Links ───
export const SOCIAL_LINKS = {
  twitter: `https://x.com/${SITE_CONFIG.twitterHandle.slice(1)}`,
  discord: "https://discord.gg/CkD9QWjsHm",
  // Points at the currently joinable group. The first group (Hpx42q1A…) is full
  // but still active — members stay, new joiners come here.
  whatsapp: "https://chat.whatsapp.com/HSNkqvKklyZBvI3zcpEMhX",
  linkedin: "https://linkedin.com/company/claude-community-kenya",
  lumaNairobi: "https://luma.com/sbsa789m",
  lumaMombasa: "https://luma.com/vsf5re14",
  lumaGlobal: "https://luma.com/claudecommunity",
  instagram: "https://instagram.com/claudecommunitykenya",
  facebook: "https://facebook.com/claudecommunitykenya",
} as const;

// ─── Footer Links ───
export const FOOTER_SECTIONS = [
  {
    title: "Quick Links",
    links: [
      { label: "Home", href: "/" },
      { label: "Events", href: "/events" },
      { label: "Showcase", href: "/showcase" },
      { label: "Blog", href: "/blog" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Team", href: "/about#team" },
      { label: "Join", href: "/join" },
      { label: "Discord", href: SOCIAL_LINKS.discord },
      { label: "WhatsApp", href: SOCIAL_LINKS.whatsapp },
      { label: "Twitter", href: SOCIAL_LINKS.twitter },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Getting Started", href: "/resources/getting-started" },
      { label: "Claude Code", href: "/resources/claude-code" },
      { label: "Courses", href: "/resources/courses" },
      { label: "Useful Links", href: "/resources#links" },
    ],
  },
  {
    title: "Cities",
    links: [
      { label: "Nairobi", href: SOCIAL_LINKS.lumaNairobi },
      { label: "Mombasa", href: SOCIAL_LINKS.lumaMombasa },
      { label: "More cities — request one", href: "/join" },
    ],
  },
] as const;

// ─── Contact ───
// ─── Feeds ───
/** Page size shared by the community/showcase feed queries and their pagination UI. */
export const FEED_PAGE_SIZE = 20;

export const CONTACT = {
  email: "claudecommunitykenya@gmail.com",
  phone: "+254 707 311 659",
  city: "Nairobi, Kenya",
} as const;

// ─── Official Resource URLs ───
export const RESOURCE_URLS = {
  claude: "https://claude.ai",
  claudeCode: "https://docs.anthropic.com/en/docs/claude-code",
  anthropic: "https://anthropic.com",
  docs: "https://docs.anthropic.com",
  api: "https://docs.anthropic.com/en/docs/api-reference",
} as const;
