import type { Metadata } from "next";
import { H1, LEAD, SectionHeading, WRAP } from "@/components/karibu/kit";
import { GuideRow } from "@/components/karibu/GuideRow";
import { GuideRows, LearnFaq, SuggestedPath, type LearnCard } from "@/components/karibu/KaribuLearn";
import { ResourceLinks } from "@/components/karibu/ResourceLinks";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getPublishedGuides } from "@/lib/guides/queries";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Learn",
  description:
    "Master Claude Code, the Claude API, and AI workflows. Free tutorials, courses, and learning paths curated for Kenyan developers.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources",
  },
  openGraph: {
    title: "Learn | Claude Community Kenya",
    description:
      "Master Claude Code, the Claude API, and AI workflows. Free tutorials, courses, and learning paths curated for Kenyan developers.",
    url: "https://www.claudekenya.org/resources",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

const resourceCards: readonly LearnCard[] = [
  {
    title: "Getting Started",
    href: "/resources/getting-started",
    description:
      "New to Claude? Start here. Learn what Claude is and how to begin.",
  },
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
    title: "Courses & Learning Paths",
    href: "/resources/courses",
    description:
      "Free structured courses from Anthropic — from API basics to advanced tool use.",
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
];

export default async function ResourcesPage() {
  // DB is unreachable at build time in some environments (see sitemap.ts and
  // blog/[slug]/page.tsx for the same guard) — an empty guides list degrades
  // to the section's empty state rather than failing the build.
  const guides = await getPublishedGuides().catch(() => []);

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Learn" }]} />

      <header className={`${WRAP} pb-2 pt-8 sm:pt-12`}>
        <div data-hero-rise="">
          <p className="mb-3 font-inter text-small font-medium text-clay">Learn</p>
          <h1 className={`${H1} mb-3`}>Learn Claude, step by step.</h1>
          <p className={`${LEAD} max-w-[620px]`}>
            Notes, guides and courses from the community, free to download and share.
          </p>
        </div>
      </header>

      <SuggestedPath />
      <GuideRows cards={resourceCards} />

      {guides.length > 0 && (
        <section id="guides" aria-labelledby="guides-heading" className={`${WRAP} py-6 sm:py-10`}>
          <SectionHeading id="guides-heading" title="Guides and notes" />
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
