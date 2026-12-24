import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import { Masthead, SectionHeading, SlabMotion, WRAP } from "@/components/karibu/kit";
import { GuideRow } from "@/components/karibu/GuideRow";
import { LearnFaq, LearnPath, type LearnStep } from "@/components/karibu/KaribuLearn";
import inner from "@/components/karibu/inner/Inner.module.css";
import { ResourceLinks } from "@/components/karibu/ResourceLinks";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getPublishedGuides } from "@/lib/data";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Learn",
  description:
    "Master Claude Code, the Claude API, and AI workflows. Free tutorials, courses, and learning paths curated for Kenyan developers.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Learn | Claude Community Kenya",
    description:
      "Master Claude Code, the Claude API, and AI workflows. Free tutorials, courses, and learning paths curated for Kenyan developers.",
    url: "https://www.claudekenya.org/resources",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

/** The path in reading order; every guide belongs to the step that needs it. */
const STEPS: readonly LearnStep[] = [
  {
    title: "Prompt with confidence",
    body: "Learn the basics and get a real result in an afternoon.",
    cards: [
      {
        title: "Getting Started",
        href: "/resources/getting-started",
        description:
          "New to Claude? Start here. Learn what Claude is and how to begin.",
      },
      {
        title: "Courses & Learning Paths",
        href: "/resources/courses",
        description:
          "Free structured courses from Anthropic — from API basics to advanced tool use.",
      },
    ],
  },
  {
    title: "Build with Claude Code",
    body: "Ship a small app or tool end to end.",
    cards: [
      {
        title: "Claude Code",
        href: "/resources/claude-code",
        description:
          "Master the CLI tool that's changing how developers build software.",
      },
      {
        title: "Advanced Workflows",
        href: "/resources/workflows",
        description:
          "Agentic patterns, plan mode, git worktrees, and production strategies.",
      },
      {
        title: "Claude API Guide",
        href: "/resources/api-guide",
        description:
          "Complete API reference — authentication, models, streaming, tool use, and code examples.",
      },
      {
        title: "Production Guide",
        href: "/resources/production-guide",
        description:
          "Deploy Claude to production — error handling, rate limits, cost optimization, and security.",
      },
    ],
  },
  {
    title: "Come to a workshop",
    body: "Go further with people who'll help in person.",
    cards: [],
  },
];

export default async function ResourcesPage() {
  // DB is unreachable at build time in some environments (see sitemap.ts and
  // blog/[slug]/page.tsx for the same guard) — an empty guides list degrades
  // to the section's empty state rather than failing the build.
  const guides = await getPublishedGuides().catch(() => []);

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Learn" }]} />

      <SlabMotion />
      <Masthead title="Learn" lead="Notes, guides and courses from the community, free to download and share." />
      <LearnPath steps={STEPS} />

      {guides.length > 0 && (
        <section id="guides" aria-labelledby="guides-heading" className={`${WRAP} ${inner.section}`}>
          <SectionHeading id="guides-heading" title="Guides and notes" large />
          <ul className="divide-y divide-sand border-y border-sand">
            {guides.map((guide) => (
              <GuideRow key={guide.slug} guide={guide} />
            ))}
          </ul>
        </section>
      )}

      <ResourceLinks />
      <LearnFaq />
    </>
  );
}
