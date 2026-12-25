import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import { ARTICLE_CODE, ARTICLE_LINK, ArticleLayout, ArticleSection, ArticleTip } from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { NewTabNote, SUBHEAD } from "@/components/karibu/kit";

export const metadata: Metadata = {
  title: "Claude Code Guide",
  description:
    "Master Claude Code — Anthropic's CLI tool for building software with Claude directly in your terminal.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources/claude-code",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Claude Code Guide | Claude Community Kenya",
    description:
      "Master Claude Code — Anthropic's CLI tool for building software with Claude directly in your terminal.",
    url: "https://www.claudekenya.org/resources/claude-code",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

const JUMP_LINKS = [
  { id: "what-is-claude-code", label: "What is Claude Code?" },
  { id: "installation", label: "Installation" },
  { id: "key-commands", label: "Key commands" },
  { id: "project-configuration", label: "Project configuration" },
  { id: "multi-instance", label: "Multiple instances" },
  { id: "learn-more", label: "Learn more" },
];

const INSTALL_CODE = `# Install globally with npm
npm install -g @anthropic-ai/claude-code

# Navigate to your project
cd your-project

# Start Claude Code
claude`;

const KEY_COMMANDS_CODE = `# Start interactive session
claude

# Direct task
claude "task"

# Start in plan mode (Shift+Tab switches mid-session)
claude --permission-mode plan

# Show help
/help

# Clear conversation
/clear

# Show token usage
/cost

# Compact conversation
/compact`;

const CLAUDE_MD_EXAMPLE = `# My Project

## Tech Stack
- Next.js, TypeScript, Tailwind CSS

## Conventions
- Use App Router
- Prefer server components
- Import paths use @/ alias

## Testing
- Use Vitest for unit tests
- Run: npm run test`;

const PARALLEL_SESSIONS_CODE = `# Terminal 1 — Architecture & Planning
claude --permission-mode plan

# Terminal 2 — Feature Development
claude

# Terminal 3 — Tests & Debugging
claude`;

const DOC_LINKS = [
  {
    href: "https://docs.anthropic.com/en/docs/claude-code",
    label: "Claude Code Documentation",
    note: "Official guide and reference",
  },
  { href: "https://docs.anthropic.com", label: "Anthropic API Docs", note: "Full API documentation" },
  {
    href: "https://github.com/anthropics/anthropic-cookbook",
    label: "Anthropic Cookbook",
    note: "Code examples and patterns",
  },
  {
    href: "https://github.com/anthropics/anthropic-sdk-typescript",
    label: "TypeScript SDK",
    note: "Official TypeScript/JavaScript SDK",
  },
];

export default function ClaudeCodePage() {
  return (
    <ArticleLayout
      title="Claude Code Guide"
      lead="A guide to Anthropic's AI-powered coding assistant."
      jumpLinks={JUMP_LINKS}
    >
      <ArticleSection id="what-is-claude-code" title="What is Claude Code?">
        <p>
          Claude Code is a command-line tool from Anthropic for building software with Claude directly in your
          terminal. It brings agentic AI capabilities to your development workflow, allowing Claude to read your
          codebase, understand context, plan changes, and execute them — all from the command line.
        </p>
        <p>
          Unlike traditional code completion tools, Claude Code operates as an autonomous agent. It can navigate your
          project structure, understand architectural patterns, create and modify files, run tests, and even fix its
          own errors — making it a true AI pair programmer.
        </p>
      </ArticleSection>

      <ArticleSection id="installation" title="Installation">
        <CodeBlock code={INSTALL_CODE} label="Install commands" />
        <p className="text-body sm:text-small text-ink-muted">
          Requires Node.js 18+ and an Anthropic API key or active Claude Pro/Team subscription.
        </p>
      </ArticleSection>

      <ArticleSection id="key-commands" title="Key Commands">
        <CodeBlock code={KEY_COMMANDS_CODE} label="Key commands" />
      </ArticleSection>

      <ArticleSection id="project-configuration" title="Project Configuration">
        <p>
          The <code className={ARTICLE_CODE}>CLAUDE.md</code> file is a special project
          configuration file that Claude Code reads automatically when starting a session. It acts as persistent
          context, telling Claude about your project&apos;s tech stack, conventions, and preferences.
        </p>
        <p>
          Place it in your project root. Claude will follow these instructions across every session — no need to
          repeat yourself.
        </p>
        <CodeBlock code={CLAUDE_MD_EXAMPLE} label="Example CLAUDE.md" />
      </ArticleSection>

      <ArticleSection id="multi-instance" title="Multi-Instance Workflows">
        <p>
          One of the most powerful patterns with Claude Code is running multiple instances simultaneously. Each
          instance maintains its own conversation context, allowing you to parallelize your development workflow.
        </p>
        <p>
          Use three terminals for maximum productivity: one for high-level planning, one for active feature
          development, and one for tests and debugging.
        </p>
        <CodeBlock code={PARALLEL_SESSIONS_CODE} label="Three parallel sessions" />
        <ArticleTip>
          Use a terminal multiplexer like tmux or Warp to manage multiple panes efficiently. This mirrors how
          professional developers at Anthropic use Claude Code in production.
        </ArticleTip>
      </ArticleSection>

      <ArticleSection id="learn-more" title="Learn More">
        <h3 className={SUBHEAD}>Official Documentation</h3>
        <ul className="space-y-3">
          {DOC_LINKS.map((doc) => (
            <li key={doc.href}>
              <a
                href={doc.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 items-center ${ARTICLE_LINK}`}
              >
                {doc.label}
                <NewTabNote />
              </a>
              <span className="block text-body sm:text-small text-ink-muted">{doc.note}</span>
            </li>
          ))}
        </ul>
      </ArticleSection>
    </ArticleLayout>
  );
}
