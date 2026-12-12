import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { DigitalDocumentSchema } from "@/components/schema/DigitalDocumentSchema";
import { getGuideBySlug, getPublishedGuideSlugs } from "@/lib/guides/queries";
import { GUIDE_AUDIENCE_LABELS, guideMetaLine, type GuideAudience } from "@/lib/guides";
import { withDownload } from "@/lib/download-url";
import { ARTICLE_LINK, ArticleLayout } from "@/components/karibu/ArticleLayout";
import { BTN_PRIMARY, META } from "@/components/karibu/kit";
import { formatDate } from "@/lib/utils";
import { SITE_CONFIG } from "@/lib/constants";

export const revalidate = 600;

export async function generateStaticParams() {
  const slugs = await getPublishedGuideSlugs().catch(() => []);
  return slugs.map((slug) => ({ slug }));
}

interface GuidePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = await getGuideBySlug(slug);

  if (!guide) {
    return { title: `Guide Not Found | ${SITE_CONFIG.name}` };
  }

  const url = `${SITE_CONFIG.url}/resources/guides/${guide.slug}`;
  const ogImage = guide.coverUrl ?? `${SITE_CONFIG.url}/opengraph-image`;

  return {
    title: `${guide.title} | ${SITE_CONFIG.name}`,
    description: guide.summary,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: guide.title,
      description: guide.summary,
      url,
      siteName: SITE_CONFIG.name,
      type: "article",
      images: [{ url: ogImage }],
    },
  };
}

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = await getGuideBySlug(slug);

  if (!guide) {
    notFound();
  }

  const audienceLabel = GUIDE_AUDIENCE_LABELS[guide.audience as GuideAudience] ?? guide.audience;
  const downloadHref = withDownload(guide.fileUrl, `${guide.slug}.pdf`);

  const metaLine = `Published ${formatDate(guide.publishedAt)} · ${audienceLabel} · ${guideMetaLine(guide.fileSize, guide.pageCount)}`;

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Learn", url: "/resources" },
          { name: guide.title },
        ]}
      />
      <DigitalDocumentSchema
        guide={{
          slug: guide.slug,
          title: guide.title,
          summary: guide.summary,
          fileUrl: guide.fileUrl,
          publishedAt: guide.publishedAt,
        }}
      />

      <ArticleLayout title={guide.title} lead={guide.summary} meta={metaLine}>
        <div>
          <a href={downloadHref} download className={BTN_PRIMARY}>
            Download PDF
          </a>
        </div>

        <div className="overflow-hidden rounded-card border border-sand">
          <iframe src={guide.fileUrl} title={`${guide.title}: PDF reader`} className="h-[80vh] w-full" />
        </div>
        <p className={META}>
          If the reader does not load,{" "}
          <a href={downloadHref} download className={ARTICLE_LINK}>
            download the PDF
          </a>
          .
        </p>
      </ArticleLayout>
    </>
  );
}
