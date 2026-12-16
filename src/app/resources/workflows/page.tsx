import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import { ARTICLE_CODE, ArticleLayout, ArticleSection, ArticleTip } from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { SUBHEAD } from "@/components/karibu/kit";

export const metadata: Metadata = {
  title: "Advanced Workflows",
  description:
    "Agentic development patterns, plan mode, git worktrees, and production strategies for building with Claude Code.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources/workflows",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Advanced Workflows | Claude Community Kenya",
    description:
      "Agentic development patterns, plan mode, git worktrees, and production strategies for building with Claude Code.",
    url: "https://www.claudekenya.org/resources/workflows",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

const JUMP_LINKS = [
  { id: "agentic-development", label: "Agentic development" },
  { id: "plan-mode", label: "Plan mode" },
  { id: "parallel-workflows", label: "Parallel workflows" },
];

const EFFECTIVE_USE_TIPS = [
  {
    lead: "Write a thorough CLAUDE.md",
    text: "The more context Claude has about your project, the better its autonomous decisions will be.",
  },
  {
    lead: "Start with plan mode",
    text: "For complex tasks, let Claude analyze first before making changes.",
  },
  {
    lead: "Be specific about constraints",
    text: "Tell Claude what NOT to change. Boundaries lead to better results.",
  },
  {
    lead: "Use git as your safety net",
    text: "Commit before major changes. You can always roll back.",
  },
  {
    lead: "Review changes incrementally",
    text: "Check diffs after each task rather than at the end of a long session.",
  },
];

const PLAN_MODE_COMMAND = "claude --permission-mode plan";

const PLAN_MODE_PROMPT = `I need to add user authentication to this Next.js app.
Please analyze the codebase and propose an approach.`;

const PLAN_MODE_STEPS = [
  "Read your project structure",
  "Identify existing patterns",
  "Propose implementation steps",
  "Wait for your approval",
  "Execute the plan",
];

const WORKTREE_SETUP_CODE = `# Create worktrees for parallel development
git worktree add ../project-feature-a feature-a
git worktree add ../project-feature-b feature-b

# Run Claude in each worktree
cd ../project-feature-a && claude
cd ../project-feature-b && claude`;

export default function WorkflowsPage() {
  return (
    <ArticleLayout
      title="Advanced Workflows"
      lead="Advanced strategies for getting more done with Claude."
      jumpLinks={JUMP_LINKS}
    >
      <ArticleSection id="agentic-development" title="Agentic Development">
        <p>
          Agentic development is a paradigm where Claude Code operates as an autonomous agent that can read your entire
          codebase, understand architecture, plan changes, and execute them — all with minimal guidance.
        </p>
        <p>
          Unlike traditional autocomplete or chat-based coding assistants, an agentic workflow means Claude takes
          initiative: it explores files, identifies patterns, proposes solutions, and implements them across multiple
          files simultaneously.
        </p>
        <h3 className={SUBHEAD}>Tips for effective agentic use</h3>
        <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-clay">
          {EFFECTIVE_USE_TIPS.map((tip) => (
            <li key={tip.lead}>
              <span className="font-semibold text-ink">{tip.lead}</span> — {tip.text}
              {tip.lead === "Start with plan mode" ? (
                <>
                  {" "}
                  Start with <code className={ARTICLE_CODE}>claude --permission-mode plan</code>, or press Shift+Tab
                  mid-session.
                </>
              ) : null}
            </li>
          ))}
        </ol>
      </ArticleSection>

      <ArticleSection id="plan-mode" title="Plan Mode">
        <CodeBlock code={PLAN_MODE_COMMAND} label="Start Claude Code in plan mode" />
        <p>Then give Claude a task, for example:</p>
        <CodeBlock code={PLAN_MODE_PROMPT} label="Example prompt" />
        <p>Claude will:</p>
        <ol className="list-decimal space-y-2 pl-6 marker:text-clay">
          {PLAN_MODE_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <ArticleTip>
          <strong className="font-semibold text-ink">Why plan mode?</strong> Plan mode is essential for tasks that
          touch multiple files or require architectural decisions. It prevents Claude from making premature changes
          and gives you a chance to steer the approach before any code is written. Think of it as a design review with
          your AI collaborator.
        </ArticleTip>
      </ArticleSection>

      <ArticleSection id="parallel-workflows" title="Parallel Workflows">
        <p>
          Git worktrees let you check out multiple branches simultaneously in different directories. Combined with
          Claude Code, this enables true parallel development — working on multiple features at the same time, each
          with its own Claude session.
        </p>
        <CodeBlock code={WORKTREE_SETUP_CODE} label="Worktree setup commands" />
        <ArticleTip>
          <strong className="font-semibold text-ink">A typical split:</strong>
          <ul className="mt-2 space-y-2">
            <li>
              <code className={ARTICLE_CODE}>worktree-a/</code> — Claude builds the auth system
            </li>
            <li>
              <code className={ARTICLE_CODE}>worktree-b/</code> — Claude builds the dashboard UI
            </li>
            <li>
              <code className={ARTICLE_CODE}>main/</code> — You review and merge completed work
            </li>
          </ul>
        </ArticleTip>
      </ArticleSection>
    </ArticleLayout>
  );
}
