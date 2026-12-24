import type { Metadata } from "next";
import Link from "next/link";
import {
  ARTICLE_CODE,
  ARTICLE_LINK,
  ArticleLayout,
  ArticleLinkCards,
  ArticleSection,
} from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { BADGE_SAND, NewTabNote } from "@/components/karibu/kit";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";
import { CLAUDE_MODELS, CLAUDE_MODELS_SOURCE_URL, CLAUDE_PRICING_URL } from "@/data/claude-models";

export const metadata: Metadata = {
  title: "Claude API Complete Guide",
  description:
    "Complete guide to the Claude API — authentication, models, streaming, tool use, and code examples for Kenyan developers building with Claude.",
  alternates: {
    canonical: `${SITE_CONFIG.url}/resources/api-guide`,
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Claude API Complete Guide | Claude Community Kenya",
    description:
      "Complete guide to the Claude API — authentication, models, streaming, tool use, and code examples for Kenyan developers building with Claude.",
    url: `${SITE_CONFIG.url}/resources/api-guide`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

const models = [
  {
    id: CLAUDE_MODELS.fable.id,
    label: "Newest family",
    description: "The Fable line in the current lineup. See the models overview for what it is best at.",
  },
  {
    id: CLAUDE_MODELS.opus.id,
    label: "Deep reasoning",
    description: "For complex reasoning, analysis and nuanced tasks.",
  },
  {
    id: CLAUDE_MODELS.sonnet.id,
    label: "Best Balance",
    description: "Excellent performance with faster speed. Ideal for most production use cases.",
  },
  {
    id: CLAUDE_MODELS.haiku.id,
    label: "Fastest",
    description: "Near-instant responses. Perfect for high-volume, latency-sensitive applications.",
  },
];

const JUMP_LINKS = [
  { id: "overview", label: "Overview" },
  { id: "authentication", label: "Authentication" },
  { id: "models", label: "Models" },
  { id: "basic-request", label: "Basic request" },
  { id: "streaming", label: "Streaming" },
  { id: "tool-use", label: "Tool use" },
  { id: "system-prompts", label: "System prompts" },
  { id: "rate-limits", label: "Rate limits" },
  { id: "sdk", label: "SDK" },
];

const ENV_CODE = `# Store your key securely
ANTHROPIC_API_KEY=sk-ant-...

# Never commit this file to git
echo ".env" >> .gitignore`;

const AUTH_HEADER_CODE = `// Correct: server-side only
const apiKey = process.env.ANTHROPIC_API_KEY;

// Request header
"x-api-key": apiKey,
"anthropic-version": "2023-06-01",
"content-type": "application/json"`;

const BASIC_REQUEST_CODE = `// Using the Anthropic TypeScript SDK
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const message = await client.messages.create({
  model: "${CLAUDE_MODELS.sonnet.id}",
  max_tokens: 1024,
  messages: [
    { role: "user", content: "Explain recursion in simple terms." }
  ],
});

// Access the response
console.log(message.content[0].text);`;

const RESPONSE_STRUCTURE_CODE = `// Response object
{
  "id": "msg_01XFDUDYJgAACzvnptvVoYEL",
  "type": "message",
  "role": "assistant",
  "content": [{
    "type": "text",
    "text": "Recursion is..."
  }],
  "model": "${CLAUDE_MODELS.sonnet.id}",
  "stop_reason": "end_turn",
  "usage": { "input_tokens": 12, "output_tokens": 142 }
}`;

const STREAMING_CODE = `// Stream responses token by token
const stream = client.messages.stream({
  model: "${CLAUDE_MODELS.sonnet.id}",
  max_tokens: 1024,
  messages: [{ role: "user", content: prompt }],
});

// Process each chunk as it arrives
for await (const chunk of stream) {
  if (chunk.type === "content_block_delta") {
    process.stdout.write(chunk.delta.text);
  }
}

// Get the final message
const finalMessage = await stream.finalMessage();`;

const TOOL_DEFINITION_CODE = `// Define a tool
const tools = [{
  name: "get_weather",
  description: "Get current weather for a city",
  input_schema: {
    type: "object",
    properties: {
      city: { type: "string", description: "City name" }
    },
    required: ["city"]
  }
}];

// Pass tools to the API
const response = await client.messages.create({
  model: "${CLAUDE_MODELS.sonnet.id}",
  max_tokens: 1024,
  tools,
  messages: [{ role: "user", content: "What is the weather in Nairobi?" }]
});`;

const SYSTEM_PROMPT_CODE = `// System prompt sets Claude's behavior
const response = await client.messages.create({
  model: "${CLAUDE_MODELS.sonnet.id}",
  max_tokens: 1024,
  system: "You are a helpful assistant for Kenyan developers. You provide code examples in TypeScript and Python. Always mention community resources at claudekenya.org",
  messages: [{ role: "user", content: userMessage }]
});`;

const RETRY_CODE = `// Exponential backoff with jitter
async function callWithRetry(fn: () => Promise<unknown>, maxRetries = 3) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (err: unknown) {
      if (err instanceof Anthropic.RateLimitError && i < maxRetries) {
        const delay = Math.min(1000 * 2 ** i + Math.random() * 500, 60000);
        await new Promise(r => setTimeout(r, delay));
      } else throw err;
    }
  }
}`;

const SDK_CODE = `# TypeScript / JavaScript
npm install @anthropic-ai/sdk

# Python
pip install anthropic`;

const NEXT_STEPS = [
  {
    href: "/resources/production-guide",
    title: "Production Guide",
    description: "Error handling, retries, monitoring, and deploying Claude to production.",
  },
  {
    href: "/resources/claude-code",
    title: "Claude Code Guide",
    description: "Build software directly from your terminal with Claude Code CLI.",
  },
  {
    href: "/blog",
    title: "Community Blog",
    description: "Real examples and tutorials from Kenyan developers building with Claude.",
  },
];

export default function ApiGuidePage() {
  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Learn", url: "/resources" },
          { name: "Claude API Guide" },
        ]}
      />
      <ArticleLayout
        title="API Reference"
        lead="A complete reference for integrating Claude into your applications."
        jumpLinks={JUMP_LINKS}
      >
        <ArticleSection id="overview" title="Claude API Overview">
          <p>
            The Claude API is a REST API provided by Anthropic that lets you integrate Claude&apos;s intelligence into
            any application. Whether you are building a customer support bot, a code review tool, a document analyzer,
            or a fully agentic system, the API gives you direct access to Claude&apos;s capabilities.
          </p>
          <p>
            The API differs from{" "}
            <Link href="/resources/claude-code" className={ARTICLE_LINK}>
              Claude Code
            </Link>{" "}
            (which is a terminal tool for developers) in that it is meant for programmatic integration — you call it
            from your backend, your scripts, or your services.
          </p>
          <p>
            If you are new to Claude, start with our{" "}
            <Link href="/resources/getting-started" className={ARTICLE_LINK}>
              Getting Started guide
            </Link>{" "}
            before diving into the API. Once comfortable, this guide covers everything you need to build
            production-grade applications.
          </p>
        </ArticleSection>

        <ArticleSection id="authentication" title="Authentication">
          <p>
            All API requests require an API key passed in the <code className={ARTICLE_CODE}>x-api-key</code> header.
            Get your key from the{" "}
            <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              Anthropic Console
              <NewTabNote />
            </a>
            .
          </p>
          <p>
            Never expose your API key in client-side code or public repositories. Always store it as an environment
            variable and access it from your server.
          </p>
          <CodeBlock code={ENV_CODE} label="Environment file and gitignore" />
          <CodeBlock code={AUTH_HEADER_CODE} label="API key and request headers" />
        </ArticleSection>

        <ArticleSection id="models" title="Available Models">
          <ul className="space-y-4">
            {models.map((model) => (
              <li key={model.id} className="space-y-2 rounded-card border border-sand bg-paper-card p-5">
                <span className={`${BADGE_SAND} inline-block`}>{model.label}</span>
                <p className="min-w-0 break-words">
                  <code className="font-mono text-small font-semibold text-ink">{model.id}</code>
                </p>
                <p className="text-body sm:text-small text-ink-soft">{model.description}</p>
              </li>
            ))}
          </ul>
          <p className="text-body sm:text-small text-ink-muted">
            Check the{" "}
            <a href={CLAUDE_MODELS_SOURCE_URL} target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              models overview
              <NewTabNote />
            </a>{" "}
            for the latest model IDs and context window sizes, and the{" "}
            <a href={CLAUDE_PRICING_URL} target="_blank" rel="noopener noreferrer" className={ARTICLE_LINK}>
              pricing page
              <NewTabNote />
            </a>{" "}
            for current prices.
          </p>
        </ArticleSection>

        <ArticleSection id="basic-request" title="Basic Usage">
          <CodeBlock code={BASIC_REQUEST_CODE} label="Basic request, TypeScript" />
          <CodeBlock code={RESPONSE_STRUCTURE_CODE} label="Response structure" />
        </ArticleSection>

        <ArticleSection id="streaming" title="Streaming Responses">
          <p>
            Streaming lets you display Claude&apos;s response as it generates, rather than waiting for the full reply.
            This is essential for chat interfaces and any experience where responsiveness matters.
          </p>
          <p>
            The API uses Server-Sent Events (SSE) for streaming. The TypeScript SDK handles this with an async iterator
            pattern.
          </p>
          <CodeBlock code={STREAMING_CODE} label="Streaming, TypeScript" />
        </ArticleSection>

        <ArticleSection id="tool-use" title="Tool Use">
          <p>
            Tool use (also called function calling) lets Claude invoke functions you define. Claude decides when to
            call a tool, passes the right parameters, and you execute the function — returning the result for Claude
            to incorporate into its response.
          </p>
          <p>
            This is the foundation for building agentic applications: web search, database queries, API calls, file
            operations, and more.
          </p>
          <CodeBlock code={TOOL_DEFINITION_CODE} label="Tool definition, TypeScript" />
        </ArticleSection>

        <ArticleSection id="system-prompts" title="System Prompts">
          <CodeBlock code={SYSTEM_PROMPT_CODE} label="System prompt, TypeScript" />
        </ArticleSection>

        <ArticleSection id="rate-limits" title="Rate Limits">
          <p>
            The API enforces rate limits on requests per minute (RPM) and tokens per minute (TPM). Your limits depend
            on your account tier. When you hit a limit, the API returns a{" "}
            <code className={ARTICLE_CODE}>429 Too Many Requests</code> response.
          </p>
          <p>
            For production applications, implement exponential backoff with jitter. Start with a 1-second delay,
            double on each retry, add random jitter, and cap at 60 seconds. See our{" "}
            <Link href="/resources/production-guide" className={ARTICLE_LINK}>
              Production Guide
            </Link>{" "}
            for complete retry logic.
          </p>
          <CodeBlock code={RETRY_CODE} label="Retry with backoff, TypeScript" />
        </ArticleSection>

        <ArticleSection id="sdk" title="SDK Installation">
          <CodeBlock code={SDK_CODE} label="SDK install commands" />
        </ArticleSection>

        <ArticleSection id="next-steps" title="Next Steps">
          <ArticleLinkCards items={NEXT_STEPS} />
          <p>
            Have questions or want to share what you built?{" "}
            <Link href="/join" className={ARTICLE_LINK}>
              Join Claude Community Kenya
            </Link>{" "}
            on Discord — our community members help each other troubleshoot API issues daily. Check out{" "}
            <Link href="/events" className={ARTICLE_LINK}>
              upcoming events
            </Link>{" "}
            for live workshops on Claude API development.
          </p>
        </ArticleSection>
      </ArticleLayout>
    </>
  );
}
