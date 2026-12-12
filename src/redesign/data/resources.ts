import { site } from "./site";

/**
 * The /resources library. One list holds the six guides and the curated links, so search, filters and
 * counts work across all of them. Every curated link has a type, a level and a one-line reason to click.
 * Official destinations were checked on 2 December 2026. Add a link by adding one object here.
 */
export type ResourceKind = "guide" | "official" | "community" | "tool";
export type ResourceLevel = "start" | "build" | "ship";

export interface Resource {
  id: string;
  kind: ResourceKind;
  level: ResourceLevel;
  title: string;
  /** One line: why you would click. */
  reason: string;
  href: string;
  external: boolean;
  /** Small meta label, for example "8 min" or "Kenya". */
  meta: string;
  featured?: boolean;
}

export const kindLabel: Record<ResourceKind, string> = { guide: "Guide", official: "Official docs", community: "Community", tool: "Tool" };
export const filterLabel: Record<ResourceKind, string> = { guide: "Guides", official: "Official docs", community: "Community", tool: "Tools" };
export const levels: { id: ResourceLevel; label: string; blurb: string }[] = [
  { id: "start", label: "Start", blurb: "Your first prompts, the basics and the people to ask." },
  { id: "build", label: "Build", blurb: "Claude Code, the API, and the docs you will keep open." },
  { id: "ship", label: "Ship", blurb: "Taking something real to real users." },
];

/** Guide slug to level. Titles, summaries and minutes come from guides.ts. */
export const guideLevels: Record<string, ResourceLevel> = {
  "getting-started": "start",
  courses: "start",
  "claude-code": "build",
  workflows: "build",
  "api-guide": "build",
  "production-guide": "ship",
};

export const curated: Resource[] = [
  { id: "academy", kind: "official", level: "start", featured: true, title: "Claude Academy", reason: "Free official courses from Anthropic, from Claude 101 to building with the API.", href: "https://academy.claude.com/", external: true, meta: "Official" },
  { id: "claude-ai", kind: "tool", level: "start", title: "Claude.ai", reason: "Try your prompts in the app before you build anything.", href: "https://claude.ai", external: true, meta: "Anthropic" },
  { id: "platform-docs", kind: "official", level: "build", title: "Claude Platform documentation", reason: "The quickstart, API reference and guides for building with Claude.", href: "https://platform.claude.com/docs/en/home", external: true, meta: "Official" },
  { id: "code-docs", kind: "official", level: "build", title: "Claude Code documentation", reason: "Install, commands, memory and settings for Claude Code.", href: "https://code.claude.com/docs/en/overview", external: true, meta: "Official" },
  { id: "models", kind: "official", level: "build", title: "Models overview", reason: "Compare the current models and copy the exact model ID to use.", href: "https://platform.claude.com/docs/en/models/overview", external: true, meta: "Official" },
  { id: "prompting", kind: "official", level: "start", title: "Prompt engineering", reason: "How to write prompts that give specific, useful answers.", href: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview", external: true, meta: "Official" },
  { id: "tool-use", kind: "official", level: "build", title: "Tool use", reason: "Let Claude call your own functions, such as a price lookup.", href: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview", external: true, meta: "Official" },
  { id: "thinking", kind: "official", level: "build", title: "Thinking", reason: "How Claude reasons before it answers, and how to control it.", href: "https://platform.claude.com/docs/en/build-with-claude/extended-thinking", external: true, meta: "Official" },
  { id: "caching", kind: "official", level: "ship", title: "Prompt caching", reason: "Cut cost and latency when you send the same long context again.", href: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching", external: true, meta: "Official" },
  { id: "cookbook", kind: "official", level: "build", title: "Claude Cookbooks", reason: "Runnable examples for common patterns such as RAG and agents.", href: "https://github.com/anthropics/claude-cookbooks", external: true, meta: "GitHub" },
  { id: "skills", kind: "tool", level: "build", title: "Agent Skills", reason: "Official examples of skills that teach Claude your standards.", href: "https://github.com/anthropics/skills", external: true, meta: "GitHub" },
  { id: "sdk-py", kind: "tool", level: "build", title: "Anthropic Python SDK", reason: "The official Python library for the Claude API.", href: "https://github.com/anthropics/anthropic-sdk-python", external: true, meta: "GitHub" },
  { id: "sdk-ts", kind: "tool", level: "build", title: "Anthropic TypeScript SDK", reason: "The official TypeScript library, used in our API guide.", href: "https://github.com/anthropics/anthropic-sdk-typescript", external: true, meta: "GitHub" },
  { id: "mcp", kind: "tool", level: "build", title: "Model Context Protocol", reason: "The open standard for connecting Claude to your tools and data.", href: "https://modelcontextprotocol.io", external: true, meta: "Open standard" },
  { id: "vercel", kind: "tool", level: "ship", title: "Vercel", reason: "A quick way to put a prototype online. The preview of this site runs there.", href: "https://vercel.com", external: true, meta: "Hosting" },
  { id: "whatsapp", kind: "community", level: "start", title: "WhatsApp group", reason: "Day-to-day questions, answered by other builders in Kenya.", href: site.links.whatsapp, external: true, meta: "Kenya" },
  { id: "discord", kind: "community", level: "start", title: "Discord server", reason: "Longer threads, links and help with what you are building.", href: site.links.discord, external: true, meta: "Kenya" },
  { id: "luma-nairobi", kind: "community", level: "start", title: "Nairobi events on Luma", reason: "See the next meetup or workshop in Nairobi and register.", href: site.links.lumaNairobi, external: true, meta: "Nairobi" },
  { id: "luma-mombasa", kind: "community", level: "start", title: "Mombasa events on Luma", reason: "See the next meetup or workshop in Mombasa and register.", href: site.links.lumaMombasa, external: true, meta: "Mombasa" },
  { id: "swahilipot", kind: "community", level: "start", title: "Swahilipot Hub Foundation", reason: "A Kenyan hub for young people in technology and the arts.", href: "https://swahilipothub.co.ke", external: true, meta: "Kenya" },
];
