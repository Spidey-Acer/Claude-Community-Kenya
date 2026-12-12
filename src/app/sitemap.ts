import { MetadataRoute } from "next";
import { getEvents } from "@/lib/events/queries";
import { getBlogPosts } from "@/lib/blog/queries";
import { getPublishedGuides } from "@/lib/guides/queries";
import { getShowcasePosts } from "@/lib/showcase/queries";
import { listConversationsPageSlugs } from "@/lib/conversations/queries";
import { listPublishedRecapCohorts } from "@/lib/impact-lab/results/public-recap-store";

const BASE_URL = "https://www.claudekenya.org";

/** Upper bound per collection. Sitemaps allow 50,000 URLs; this is well under. */
const SITEMAP_MAX_ITEMS = 1000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [events, blogPosts, showcaseData, guides, conversationsPages, recapCohorts] = await Promise.all([
    getEvents().catch(() => []),
    getBlogPosts().catch(() => []),
    // Every approved submission type lives under /showcase. Explicit limit:
    // the default page size is 20, which would silently cap the sitemap.
    getShowcasePosts({ limit: SITEMAP_MAX_ITEMS }).catch(() => ({ items: [], total: 0 })),
    getPublishedGuides().catch(() => []),
    listConversationsPageSlugs().catch(() => []),
    listPublishedRecapCohorts().catch(() => []),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE_URL}/about`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/events`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/reports`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/showcase`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/season/kenya-ships-2026`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/join`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE_URL}/resources`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/resources/getting-started`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/resources/claude-code`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/resources/workflows`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/resources/courses`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/resources/api-guide`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/resources/production-guide`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/faq`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/get-involved`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/showcase/submit`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE_URL}/code-of-conduct`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${BASE_URL}/photos/remove`, changeFrequency: "yearly", priority: 0.3 },
    // NOTE: /login, /forgot-password, /reset-password, /verify-email,
    // /account/* deliberately omitted — auth/account pages should not be
    // indexed; the corresponding pages also export `robots: { index: false }`.
  ];

  const eventRoutes: MetadataRoute.Sitemap = events.map((event) => ({
    url: `${BASE_URL}/events/${event.slug}`,
    lastModified: event.date,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const blogRoutes: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: post.date,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const showcaseRoutes: MetadataRoute.Sitemap = showcaseData.items.map((post) => ({
    url: `${BASE_URL}/showcase/${post.slug}`,
    lastModified: post.lastActivityAt,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const guideRoutes: MetadataRoute.Sitemap = guides.map((guide) => ({
    url: `${BASE_URL}/resources/guides/${guide.slug}`,
    lastModified: guide.publishedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const conversationsRoutes: MetadataRoute.Sitemap = conversationsPages.map((page) => ({
    url: `${BASE_URL}/conversations/${page.slug}`,
    lastModified: page.date,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // Published Impact Lab recaps only. Per-team result pages
  // (/impact-lab/results/*) are noindex and stay out.
  const recapRoutes: MetadataRoute.Sitemap = recapCohorts.map((recap) => ({
    url: `${BASE_URL}/impact-lab/${recap.cohort}`,
    lastModified: recap.publishedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...staticRoutes,
    ...eventRoutes,
    ...blogRoutes,
    ...showcaseRoutes,
    ...guideRoutes,
    ...conversationsRoutes,
    ...recapRoutes,
  ];
}
