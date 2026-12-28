/** Pages already on the site that help with a night's build. */
export const GUEST_RESOURCES = [
  { href: "/resources/getting-started", title: "Getting started with Claude", line: "New to Claude? Begin here." },
  { href: "/resources/claude-code", title: "Claude Code guide", line: "Build from your terminal." },
  { href: "/resources/workflows", title: "Advanced workflows", line: "Get more done in one night." },
  { href: "/resources/api-guide", title: "Claude API guide", line: "Put Claude inside what you build." },
  { href: "/resources/courses", title: "Courses and learning paths", line: "For after the night." },
] as const;

export const startGuide = (slug: string) => ({ href: `/events/${slug}/start`, title: "How to get started", line: "Seven short steps before the night." })
