import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { ResourcesLibrary } from "@/redesign/resources/ResourcesLibrary";
import { getGuides } from "@/redesign/lib/repository";
import { curated, guideLevels, type Resource } from "@/redesign/data/resources";

export const metadata: Metadata = { title: "Learn", description: "Six short guides, plus the official Claude docs, courses and tools we use, in one library." };

const LEARN = [
  { slug: "getting-started", title: "Getting Started", reason: "New to Claude? Start here. Learn what Claude is and how to begin." },
  { slug: "claude-code", title: "Claude Code", reason: "Master the command-line tool that is changing how developers build software." },
  { slug: "workflows", title: "Advanced Workflows", reason: "Agentic patterns, plan mode, git worktrees and production strategies." },
  { slug: "courses", title: "Courses and Learning Paths", reason: "Free structured courses from Anthropic, from API basics to advanced tool use." },
  { slug: "api-guide", title: "Claude API Guide", reason: "Authentication, models, streaming, tool use and code examples." },
  { slug: "production-guide", title: "Production Guide", reason: "Deploy Claude to production: error handling, rate limits, cost and security." },
];

export default async function ResourcesPage() {
  const guides = await getGuides();
  // The fork's six learn pages (src/app/resources/*), with the descriptions from their own Learn page.
  const learnItems: Resource[] = LEARN.map((l) => ({
    id: `learn-${l.slug}`,
    kind: "guide",
    level: guideLevels[l.slug] ?? "build",
    title: l.title,
    reason: l.reason,
    href: `/resources/${l.slug}`,
    external: false,
    meta: "Guide",
    featured: l.slug === "getting-started" || l.slug === "claude-code",
  }));
  // Published community guides from the Guide table (downloads at /resources/guides/[slug]).
  const guideItems: Resource[] = [
    ...learnItems,
    ...guides.map((g) => ({
      id: `guide-${g.slug}`,
      kind: "guide" as const,
      level: "build" as const,
      title: g.title,
      reason: g.summary,
      href: `/resources/guides/${g.slug}`,
      external: false,
      meta: "Download",
    })),
  ];
  // Featured order: Getting Started, Claude Code, then the official Claude Academy card.
  const items = [...guideItems, ...curated];
  return (
    <>
      <PageHero eyebrow="Learn" title="Learn Claude, step by step." lead="Six short guides, plus the official Claude docs, courses and tools we use, in one place." />
      <section className="bg-paper">
        <Container className="pb-20">
          <ResourcesLibrary items={items} />
        </Container>
      </section>
      <CtaBand title="Learn faster in a room." lead="Workshops pair you with people who have done it before. Come to the next one." />
    </>
  );
}
