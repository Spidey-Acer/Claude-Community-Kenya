import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import {
  ARTICLE_CODE,
  ARTICLE_LINK,
  ArticleLayout,
  ArticleLinkCards,
  ArticleSection,
} from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { SITE_CONFIG } from "@/lib/constants";
import { CLAUDE_MODELS } from "@/data/claude-models";

export const metadata: Metadata = {
  title: "Building Production AI Apps with Claude | Claude Community Kenya",
  description:
    "Practical guide to deploying Claude in production — architecture patterns, error handling, rate limits, cost optimization, and real-world case studies from Kenya.",
  alternates: {
    canonical: `${SITE_CONFIG.url}/resources/production-guide`,
  },
  openGraph: {
    title: "Building Production AI Apps with Claude | Claude Community Kenya",
    description:
      "Practical guide to deploying Claude in production — architecture patterns, error handling, rate limits, cost optimization, and real-world case studies from Kenya.",
    url: `${SITE_CONFIG.url}/resources/production-guide`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

const checklist = [
  "API key stored in environment variables — never in code",
  "Retry logic with exponential backoff on rate limit errors",
  "Request timeout set (recommended: 30–120 seconds)",
  "Input validation before sending to API",
  "Response validation — check stop_reason and content type",
  "Token usage logged for cost monitoring",
  "Error states handled gracefully in the UI",
  "Streaming used for long responses (>500 tokens)",
  "System prompt tuned and versioned",
  "Load tested before launching to users",
];

const JUMP_LINKS = [
  { id: "architecture", label: "Architecture" },
  { id: "error-handling", label: "Error handling" },
  { id: "rate-limits", label: "Rate limits" },
  { id: "prompt-engineering", label: "Prompt design" },
  { id: "cost-control", label: "Cost control" },
  { id: "security", label: "Security" },
  { id: "monitoring", label: "Monitoring" },
  { id: "launch-checklist", label: "Launch checklist" },
];

const REQUEST_FLOW_CODE = `User Browser
  ↓  POST /api/assistant
Your Server (Next.js API Route)
  ↓  Validates request, checks auth
  ↓  Adds system prompt
  ↓  POST /v1/messages
Anthropic API
  ↓  Response / Stream
Your Server
  ↓  Logs usage, handles errors
User Browser`;

const API_ROUTE_CODE = `// Next.js App Router API route
import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const { message } = await req.json();
  if (!message || message.length > 4000) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const response = await client.messages.create({
    model: "${CLAUDE_MODELS.sonnet.id}",
    max_tokens: 1024,
    system: process.env.SYSTEM_PROMPT,
    messages: [{ role: "user", content: message }]
  });
  return NextResponse.json({ reply: response.content[0].text });
}`;

const ERROR_HANDLING_CODE = `import Anthropic from "@anthropic-ai/sdk";

try {
  const response = await client.messages.create(...);
} catch (err) {
  // Rate limited — retry with backoff
  if (err instanceof Anthropic.RateLimitError) {
    await delay(calculateBackoff(attempt));
  }
  // Auth failed — check API key
  else if (err instanceof Anthropic.AuthenticationError) {
    logger.error("API key invalid or missing");
  }
  // Context window exceeded
  else if (err instanceof Anthropic.BadRequestError) {
    await truncateMessages(messages);
  }
  // Transient server error — safe to retry
  else if (err instanceof Anthropic.InternalServerError) {
    await delay(5000); // wait longer
  }
  // Unknown — log and surface to user
  else throw err;
}`;

const API_KEY_SECURITY = [
  "Store in environment variables only",
  "Never in source code or git history",
  "Use secrets manager in production (AWS Secrets, GCP Secret Manager)",
  "Rotate keys periodically",
  "Set up usage alerts in Anthropic Console",
];

const PROMPT_INJECTION_DEFENSE = [
  "Validate and sanitize user input",
  "Never concatenate user input directly into system prompt",
  "Use separate message roles (system vs user)",
  "Rate-limit per user, not just per API key",
];

const MONITORING_METRICS = [
  "Input and output token counts (for cost tracking)",
  "Response latency (p50, p95, p99)",
  "stop_reason — flag any non-end_turn stops for investigation",
  "Error rate by type (rate limit, auth, server error)",
  "User feedback signals if you surface thumbs up/down",
];

const NEXT_STEPS = [
  {
    href: "/resources/api-guide",
    title: "Claude API Guide →",
    description: "Authentication, models, streaming, and tool use — the complete API reference.",
  },
  {
    href: "/resources/workflows",
    title: "Advanced Workflows →",
    description: "Agentic patterns, plan mode, git worktrees, and more Claude Code techniques.",
  },
  {
    href: "/events",
    title: "Attend a Workshop →",
    description: "Build with Claude alongside other Kenyan developers at our in-person events.",
  },
];

const SUBHEAD_CLASS = "font-inter text-subtitle font-semibold text-ink";
const BULLET_LIST = "list-disc space-y-2 pl-6 marker:text-clay";
const LEAD_IN = "font-semibold text-ink";

/** A list of ticks used for the security checklists; the tick is decorative. */
function TickList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          <CheckCircle2 className="mt-1 size-4 shrink-0 text-clay" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ProductionGuidePage() {
  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Learn", url: "/resources" },
          { name: "Production Deployment Guide" },
        ]}
      />
      <ArticleLayout
        title="Production Guide"
        lead="Everything you need to run Claude-powered applications that are reliable, cost-efficient, and ready for real users."
        jumpLinks={JUMP_LINKS}
      >
        <ArticleSection id="architecture" title="Architecture">
          <p>
            The most robust pattern for production Claude apps is a server-side proxy: your frontend calls your own
            backend, which calls the Anthropic API. This keeps your API key safe, lets you add auth, rate limiting,
            logging, and caching at the edge.
          </p>
          <p>
            For simple use cases, a Next.js API route or a lightweight Express server works well. For higher scale,
            consider a dedicated microservice that handles all LLM calls with its own queue and retry logic.
          </p>
          <h3 className={SUBHEAD_CLASS}>Request flow</h3>
          <CodeBlock code={REQUEST_FLOW_CODE} label="Request flow diagram" />
          <CodeBlock code={API_ROUTE_CODE} label="Next.js API route, TypeScript" />
        </ArticleSection>

        <ArticleSection id="error-handling" title="Error Handling">
          <p>
            The Anthropic API can return several error types. Handle each specifically rather than catching
            everything generically. The SDK exports typed error classes for each case.
          </p>
          <CodeBlock code={ERROR_HANDLING_CODE} label="Error handling, TypeScript" />
        </ArticleSection>

        <ArticleSection id="rate-limits" title="Rate Limits">
          <p>
            Rate limits apply per API key, not per user. If you have many concurrent users, you will hit limits faster
            than you expect. Strategies to manage this:
          </p>
          <ul className={BULLET_LIST}>
            <li>
              <span className={LEAD_IN}>Queue requests</span> — use a queue like BullMQ to serialize API calls and
              prevent burst spikes
            </li>
            <li>
              <span className={LEAD_IN}>Cache aggressively</span> — identical prompts get identical responses; cache
              them in Redis for 1–24 hours
            </li>
            <li>
              <span className={LEAD_IN}>Use Haiku for high volume</span> — switch to{" "}
              <code className={ARTICLE_CODE}>{CLAUDE_MODELS.haiku.id}</code> for classification, tagging, and other
              simple tasks
            </li>
            <li>
              <span className={LEAD_IN}>Monitor token headers</span> — check{" "}
              <code className={ARTICLE_CODE}>x-ratelimit-remaining-tokens</code> in responses to detect approaching
              limits early
            </li>
          </ul>
        </ArticleSection>

        <ArticleSection id="prompt-engineering" title="Prompt Design">
          <p>
            Your system prompt is the single highest-leverage variable in a production Claude app. A well-crafted
            system prompt produces consistent, predictable output; a vague one produces unreliable behavior that is
            hard to debug.
          </p>
          <p>Key principles for production system prompts:</p>
          <ul className={BULLET_LIST}>
            <li>
              <span className={LEAD_IN}>Be specific about format</span> — tell Claude exactly what output format you
              need (JSON, markdown, plain text)
            </li>
            <li>
              <span className={LEAD_IN}>Define the persona</span> — describe who Claude is in this context, its tone,
              and its limitations
            </li>
            <li>
              <span className={LEAD_IN}>Handle edge cases explicitly</span> — what should Claude do if the user asks
              something out of scope?
            </li>
            <li>
              <span className={LEAD_IN}>Version your prompts</span> — treat system prompts like code; track changes,
              test before deploying
            </li>
          </ul>
        </ArticleSection>

        <ArticleSection id="cost-control" title="Cost Optimization">
          <p>
            API costs scale with tokens (input + output). On a free side project this is negligible, but at scale it
            becomes significant. These techniques reduce cost without sacrificing quality:
          </p>
          <ul className={BULLET_LIST}>
            <li>
              <span className={LEAD_IN}>Right-size your model</span> — use{" "}
              <code className={ARTICLE_CODE}>{CLAUDE_MODELS.haiku.id}</code> for classification, extraction, and
              simple Q&amp;A. Reserve <code className={ARTICLE_CODE}>{CLAUDE_MODELS.sonnet.id}</code> for tasks that
              need deeper reasoning.
            </li>
            <li>
              <span className={LEAD_IN}>Limit max_tokens</span> — set it to the expected output length, not the
              maximum. A 200-token limit for a product description costs far less than 4096.
            </li>
            <li>
              <span className={LEAD_IN}>Truncate conversation history</span> — only pass the last N messages in
              multi-turn chats. Old context is usually irrelevant and burns tokens.
            </li>
            <li>
              <span className={LEAD_IN}>Use prompt caching</span> — for long, repeated system prompts,
              Anthropic&apos;s prompt caching feature can reduce input token costs by up to 90%.
            </li>
          </ul>
        </ArticleSection>

        <ArticleSection id="security" title="Security">
          <p>
            A compromised API key means someone else burns your credits and potentially your reputation. Treat it with
            the same care as a database password.
          </p>
          <h3 className={SUBHEAD_CLASS}>API key security</h3>
          <TickList items={API_KEY_SECURITY} />
          <h3 className={SUBHEAD_CLASS}>Prompt injection defense</h3>
          <TickList items={PROMPT_INJECTION_DEFENSE} />
        </ArticleSection>

        <ArticleSection id="monitoring" title="Monitoring">
          <p>You cannot improve what you do not measure. Log these metrics for every API call:</p>
          <ul className={BULLET_LIST}>
            {MONITORING_METRICS.map((metric) => (
              <li key={metric}>{metric}</li>
            ))}
          </ul>
        </ArticleSection>

        <ArticleSection id="launch-checklist" title="Launch Checklist">
          <TickList items={checklist} />
        </ArticleSection>

        <ArticleSection id="next-steps" title="Next Steps">
          <ArticleLinkCards items={NEXT_STEPS} />
          <p>
            Stuck on something in production?{" "}
            <Link href="/join" className={ARTICLE_LINK}>
              Join our Discord
            </Link>{" "}
            — community members share production tips and debug issues together. Also check the{" "}
            <Link href="/blog" className={ARTICLE_LINK}>
              community blog
            </Link>{" "}
            for real-world lessons from Kenyan developers shipping Claude apps.
          </p>
        </ArticleSection>
      </ArticleLayout>
    </>
  );
}
