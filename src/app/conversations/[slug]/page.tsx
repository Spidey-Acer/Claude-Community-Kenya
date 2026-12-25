import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getConversationsPageBySlug } from "@/lib/conversations/queries";
import { getNextEvent } from "@/lib/data";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";
import { BrandPattern, SectionHeading, WRAP } from "@/components/karibu/kit";
import { ConversationsHero } from "@/components/karibu/conversations/ConversationsHero";
import { StatWall } from "@/components/karibu/conversations/StatWall";
import { ContributionColumns } from "@/components/karibu/conversations/ContributionColumns";
import { ContributionForm } from "@/components/karibu/conversations/ContributionForm";
import { SeedDrawer } from "@/components/karibu/conversations/SeedDrawer";
import { ResultBanner } from "@/components/karibu/conversations/ResultBanner";
import { ReportSection } from "@/components/karibu/conversations/ReportSection";

// Rendered on every request, not ISR. The root layout reads cookies (a dynamic
// API) on every page; routes prerendered at build discover that and become
// dynamic automatically, but this route had no slugs at build time, so Next
// classified it static and every on-demand render then died with
// DYNAMIC_SERVER_USAGE (prod 500, 28 Aug). Forcing dynamic matches how every
// other public page actually runs, and the live-result flip needs freshness
// anyway.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getConversationsPageBySlug(slug);

  if (!page) {
    return { title: "Conversation Not Found" };
  }

  const url = `${SITE_CONFIG.url}/conversations/${slug}`;
  return {
    title: page.event.title,
    description: page.heroSubline,
    alternates: { canonical: url },
    openGraph: {
      images: [COMMUNITY_SHARE_IMAGE],
      title: page.heroHeadline,
      description: page.heroSubline,
      url,
      siteName: SITE_CONFIG.name,
      type: "article",
    },
  };
}

export default async function ConversationsEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getConversationsPageBySlug(slug);

  if (!page) {
    notFound();
  }

  const nextEvent = page.over ? await getNextEvent().catch(() => null) : null;

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Reports", url: "/reports" },
          { name: page.event.title },
        ]}
      />

      <div className={`${WRAP} pb-12 pt-6 lg:pt-12`}>
        <div className="space-y-12 lg:max-w-3xl">
          <div className="relative h-20 overflow-hidden rounded-card sm:h-36">
            <BrandPattern seed={slug} />
          </div>
          <ConversationsHero
            heroHeadline={page.heroHeadline}
            heroSubline={page.heroSubline}
            date={page.event.date}
            time={page.event.time}
            venue={page.event.venue}
            city={page.event.city}
            lumaUrl={page.event.lumaUrl}
          />

          {page.result && <ResultBanner result={page.result} ctaUrl={page.impactLabLumaUrl} />}

          <ReportSection reportSummary={page.reportSummary} reportUrl={page.reportUrl} />

          <StatWall stats={page.framingStats} />

          <ContributionColumns
            tableQuestions={page.tableQuestions}
            contributionsByQuestionKey={page.contributionsByQuestionKey}
            over={page.over}
            nextHref={nextEvent ? `/events/${nextEvent.slug}` : "/events"}
          />

          {page.contributionsOpen && page.tableQuestions.length > 0 && (
            <section aria-labelledby="conversations-contribute-heading">
              <SectionHeading id="conversations-contribute-heading" title="Add your voice" />
              <ContributionForm eventSlug={page.event.slug} tableQuestions={page.tableQuestions} />
            </section>
          )}

          <SeedDrawer seedProblems={page.seedProblems} />
        </div>
      </div>
    </>
  );
}
