import type { Metadata } from "next";
import Link from "next/link";
import { ARTICLE_LINK, ArticleLayout, ArticleSection } from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { BADGE_SAND, NewTabNote, SUBHEAD } from "@/components/karibu/kit";
import { COMMUNITY_SHARE_IMAGE, SOCIAL_LINKS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Getting Started with Claude",
  description:
    "New to Claude? Learn what Claude is, explore its products, and get started building in minutes.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources/getting-started",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Getting Started with Claude | Claude Community Kenya",
    description:
      "New to Claude? Learn what Claude is, explore its products, and get started building in minutes.",
    url: "https://www.claudekenya.org/resources/getting-started",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

const products = [
  {
    name: "Claude.ai",
    label: "Web & Mobile",
    description: "The main interface for chatting with Claude. Available on web and mobile apps.",
  },
  {
    name: "Claude Code",
    label: "CLI",
    description: "Build software directly from your terminal with an agentic coding assistant.",
  },
  {
    name: "Claude API",
    label: "Developer",
    description: "Integrate Claude into your own applications with a powerful REST API.",
  },
  {
    name: "Claude for Enterprise",
    label: "Business",
    description: "Team and business solutions with admin controls, SSO, and higher limits.",
  },
];

const CLAUDE_CODE_QUICKSTART_URL = "https://code.claude.com/docs/en/quickstart";

const INSTALL_COMMANDS = [
  { label: "macOS, Linux, WSL", command: "curl -fsSL https://claude.ai/install.sh | bash" },
  { label: "Windows PowerShell", command: "irm https://claude.ai/install.ps1 | iex" },
];

const pricingTiers = [
  { name: "Free", features: "Start here, with daily limits." },
  { name: "Pro", features: "For everyday use." },
  { name: "Max", features: "For heavy, all-day use." },
  { name: "Team", features: "For teams, billed per seat." },
];

const JUMP_LINKS = [
  { id: "what-is-claude", label: "What is Claude?" },
  { id: "products", label: "Products" },
  { id: "quick-setup", label: "Quick setup" },
  { id: "pricing", label: "Pricing" },
];

export default function GettingStartedPage() {
  return (
    <ArticleLayout
      title="Getting Started"
      lead="Your guide to getting started with Claude AI — from zero to productive."
      jumpLinks={JUMP_LINKS}
    >
      <ArticleSection id="what-is-claude" title="What is Claude?">
        <p>
          Claude is an AI assistant built by Anthropic, designed to be helpful, harmless, and honest. It represents a
          new approach to AI development that prioritizes safety and usefulness in equal measure.
        </p>
        <p>
          Claude excels at a wide range of tasks including coding, analysis, writing, math, and reasoning. It can
          understand and generate code in dozens of programming languages, analyze complex documents, write and edit
          content, and engage in nuanced conversations about virtually any topic.
        </p>
        <p>
          What makes Claude different is its training methodology. Anthropic uses Constitutional AI (CAI) to align
          Claude with human values, making it more reliable and trustworthy for professional and personal use.
        </p>
      </ArticleSection>

      <ArticleSection id="products" title="Claude Products">
        <ul className="space-y-4">
          {products.map((product) => (
            <li key={product.name} className="space-y-2 rounded-card border border-sand bg-paper-card p-5">
              <h3 className={SUBHEAD}>{product.name}</h3>
              <span className={`${BADGE_SAND} inline-block`}>{product.label}</span>
              <p className="text-body sm:text-small text-ink-soft">{product.description}</p>
            </li>
          ))}
        </ul>
      </ArticleSection>

      <ArticleSection id="quick-setup" title="Quick Setup">
        <ol className="list-decimal space-y-4 pl-6 marker:text-clay">
          <li>
            Create an account at{" "}
            <a href="https://claude.ai" target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              claude.ai
              <NewTabNote />
            </a>{" "}
            and pick a plan. The Pricing section below has the tiers.
          </li>
          <li className="space-y-3">
            <p>
              Optional, for coding in your terminal: follow the{" "}
              <a href={CLAUDE_CODE_QUICKSTART_URL} target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
                Claude Code quickstart
                <NewTabNote />
              </a>
              . The recommended install is:
            </p>
            {INSTALL_COMMANDS.map((install) => (
              <div key={install.label} className="space-y-1">
                <p className="text-caption text-ink-muted">{install.label}</p>
                <CodeBlock code={install.command} label={`Install command, ${install.label}`} />
              </div>
            ))}
            <p className="text-body sm:text-small">Homebrew and WinGet work too; the quickstart lists them.</p>
          </li>
          <li>
            See what is coming up on our{" "}
            <Link href="/events" className={ARTICLE_LINK}>
              events page
            </Link>
            .
          </li>
          <li>
            Join the community on{" "}
            <a href={SOCIAL_LINKS.whatsapp} target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              WhatsApp
              <NewTabNote />
            </a>{" "}
            or{" "}
            <a href={SOCIAL_LINKS.discord} target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              Discord
              <NewTabNote />
            </a>
            .
          </li>
        </ol>
      </ArticleSection>

      <ArticleSection id="pricing" title="Pricing">
        <ul className="space-y-4">
          {pricingTiers.map((tier) => (
            <li key={tier.name} className="space-y-1 rounded-card border border-sand bg-paper-card p-5">
              <h3 className={SUBHEAD}>{tier.name}</h3>
              <p className="text-body sm:text-small text-ink-soft">{tier.features}</p>
            </li>
          ))}
        </ul>
        <p className="text-body sm:text-small text-ink-muted">
          See current prices on{" "}
          <a href="https://claude.com/pricing" target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
            claude.com/pricing
            <NewTabNote />
          </a>
          .
        </p>
      </ArticleSection>
    </ArticleLayout>
  );
}
